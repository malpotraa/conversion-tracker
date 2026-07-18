import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getActor, handleRouteError, jsonError } from "@/lib/api";
import { conversionCreateSchema } from "@/lib/schemas";
import { validateCanonicalName } from "@/lib/validation";
import { logAudit } from "@/lib/audit";

export async function POST(req: NextRequest, ctx: RouteContext<"/api/clients/[id]/conversions">) {
  try {
    const { id } = await ctx.params;
    const actor = await getActor(req);
    const body = conversionCreateSchema.parse(await req.json());

    const client = await prisma.client.findUnique({
      where: { id },
      include: { platforms: true, conversions: { select: { canonicalName: true, sortOrder: true } } },
    });
    if (!client) return jsonError(404, "Client not found");

    const errors = validateCanonicalName(body.canonicalName);
    if (errors.length > 0) return jsonError(422, errors.join(" "));

    const dupe = client.conversions.some(
      (c) => c.canonicalName.toLowerCase() === body.canonicalName.toLowerCase()
    );
    if (dupe) return jsonError(409, `"${body.canonicalName}" already exists for this client.`);

    const clientPlatformIds = new Set(client.platforms.map((p) => p.platformId));
    const names = body.platformNames.filter((n) => n.platformName.length > 0);
    // Platforms named here but not yet on the client get added to it in the same
    // transaction, so a conversion can be mapped without leaving the drawer.
    const missingIds = [...new Set(names.filter((n) => !clientPlatformIds.has(n.platformId)).map((n) => n.platformId))];
    const missingPlatforms = missingIds.length
      ? await prisma.platform.findMany({ where: { id: { in: missingIds } } })
      : [];
    if (missingPlatforms.length !== missingIds.length)
      return jsonError(422, "One of the platform names references a platform that doesn't exist.");

    const maxOrder = Math.max(-1, ...client.conversions.map((c) => c.sortOrder));

    const conversion = await prisma.$transaction(async (tx) => {
      for (const platform of missingPlatforms) {
        await tx.clientPlatform.create({ data: { clientId: id, platformId: platform.id } });
        await logAudit(tx, {
          entityType: "clientPlatform",
          entityId: platform.id,
          clientId: id,
          action: "create",
          changes: { platform: { from: null, to: platform.name } },
          actor,
        });
      }
      const created = await tx.conversion.create({
        data: {
          clientId: id,
          canonicalName: body.canonicalName,
          description: body.description || null,
          isPrimary: body.isPrimary,
          inMetaBundle: body.inMetaBundle,
          status: body.status,
          sortOrder: maxOrder + 1,
          platformNames: {
            create: names.map((n) => ({
              platformId: n.platformId,
              platformName: n.platformName,
              setupStage: n.setupStage,
              notes: n.notes || null,
            })),
          },
        },
        include: { platformNames: { include: { platform: true } } },
      });
      await logAudit(tx, {
        entityType: "conversion",
        entityId: created.id,
        clientId: id,
        action: "create",
        changes: {
          canonicalName: { from: null, to: created.canonicalName },
          ...(names.length > 0
            ? Object.fromEntries(
                created.platformNames.map((pn) => [
                  `name on ${pn.platform.name}`,
                  { from: null, to: pn.platformName },
                ])
              )
            : {}),
        },
        actor,
      });
      return created;
    });

    return Response.json({ conversion }, { status: 201 });
  } catch (e) {
    return handleRouteError(e);
  }
}
