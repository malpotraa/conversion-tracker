import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getActor, handleRouteError, jsonError } from "@/lib/api";
import { conversionUpdateSchema } from "@/lib/schemas";
import { validateCanonicalName } from "@/lib/validation";
import { diffFields, logAudit, type FieldDiff } from "@/lib/audit";

export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/conversions/[id]">) {
  try {
    const { id } = await ctx.params;
    const actor = await getActor(req);
    const body = conversionUpdateSchema.parse(await req.json());

    const existing = await prisma.conversion.findUnique({
      where: { id },
      include: {
        platformNames: { include: { platform: true } },
        client: { include: { platforms: true, conversions: { select: { id: true, canonicalName: true } } } },
      },
    });
    if (!existing) return jsonError(404, "Conversion not found");

    if (body.canonicalName !== undefined && body.canonicalName !== existing.canonicalName) {
      const errors = validateCanonicalName(body.canonicalName);
      if (errors.length > 0) return jsonError(422, errors.join(" "));
      const dupe = existing.client.conversions.some(
        (c) => c.id !== id && c.canonicalName.toLowerCase() === body.canonicalName!.toLowerCase()
      );
      if (dupe) return jsonError(409, `"${body.canonicalName}" already exists for this client.`);
    }

    const clientPlatformIds = new Set(existing.client.platforms.map((p) => p.platformId));
    // Platforms named here but not yet on the client get added to it in the same
    // transaction, so a conversion can be mapped without leaving the drawer.
    const missingIds = [
      ...new Set(
        (body.platformNames ?? [])
          .filter((n) => n.platformName.length > 0 && !clientPlatformIds.has(n.platformId))
          .map((n) => n.platformId)
      ),
    ];
    const missingPlatforms = missingIds.length
      ? await prisma.platform.findMany({ where: { id: { in: missingIds } } })
      : [];
    if (missingPlatforms.length !== missingIds.length)
      return jsonError(422, "One of the platform names references a platform that doesn't exist.");

    const data: Record<string, unknown> = {};
    if (body.canonicalName !== undefined) data.canonicalName = body.canonicalName;
    if (body.description !== undefined) data.description = body.description || null;
    if (body.isPrimary !== undefined) data.isPrimary = body.isPrimary;
    if (body.inMetaBundle !== undefined) data.inMetaBundle = body.inMetaBundle;
    if (body.status !== undefined) data.status = body.status;

    const changes: FieldDiff = diffFields({ ...existing }, data, [
      "canonicalName",
      "description",
      "isPrimary",
      "inMetaBundle",
      "status",
    ]);

    const conversion = await prisma.$transaction(async (tx) => {
      for (const platform of missingPlatforms) {
        await tx.clientPlatform.create({ data: { clientId: existing.clientId, platformId: platform.id } });
        await logAudit(tx, {
          entityType: "clientPlatform",
          entityId: platform.id,
          clientId: existing.clientId,
          action: "create",
          changes: { platform: { from: null, to: platform.name } },
          actor,
        });
      }
      const updated = await tx.conversion.update({ where: { id }, data });

      if (body.platformNames) {
        const existingBySlugId = new Map(existing.platformNames.map((pn) => [pn.platformId, pn]));
        for (const entry of body.platformNames) {
          const prev = existingBySlugId.get(entry.platformId);
          const platform = await tx.platform.findUnique({ where: { id: entry.platformId } });
          const label = `name on ${platform?.name ?? "platform"}`;

          if (entry.platformName.length === 0) {
            if (prev) {
              await tx.conversionPlatformName.delete({ where: { id: prev.id } });
              changes[label] = { from: prev.platformName, to: null };
            }
            continue;
          }

          if (!prev) {
            await tx.conversionPlatformName.create({
              data: {
                conversionId: id,
                platformId: entry.platformId,
                platformName: entry.platformName,
                setupStage: entry.setupStage,
                notes: entry.notes || null,
              },
            });
            changes[label] = { from: null, to: entry.platformName };
          } else {
            const fieldChanges: string[] = [];
            if (prev.platformName !== entry.platformName) {
              changes[label] = { from: prev.platformName, to: entry.platformName };
              fieldChanges.push("name");
            }
            if (prev.setupStage !== entry.setupStage) {
              changes[`${label} stage`] = { from: prev.setupStage, to: entry.setupStage };
              fieldChanges.push("setupStage");
            }
            if ((prev.notes ?? null) !== (entry.notes || null)) fieldChanges.push("notes");
            if (fieldChanges.length > 0) {
              await tx.conversionPlatformName.update({
                where: { id: prev.id },
                data: {
                  platformName: entry.platformName,
                  setupStage: entry.setupStage,
                  notes: entry.notes || null,
                },
              });
            }
          }
        }
      }

      if (Object.keys(changes).length > 0) {
        const action =
          body.status === "archived" && existing.status !== "archived"
            ? "archive"
            : body.status && body.status !== "archived" && existing.status === "archived"
              ? "restore"
              : "update";
        await logAudit(tx, {
          entityType: "conversion",
          entityId: id,
          clientId: existing.clientId,
          action,
          changes,
          actor,
        });
      }

      return tx.conversion.findUnique({
        where: { id },
        include: { platformNames: { include: { platform: true } } },
      });
    });

    return Response.json({ conversion });
  } catch (e) {
    return handleRouteError(e);
  }
}
