import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getActor, handleRouteError, jsonError, parseDomains } from "@/lib/api";
import { clientUpdateSchema } from "@/lib/schemas";
import { diffFields, logAudit } from "@/lib/audit";

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/clients/[id]">) {
  try {
    const { id } = await ctx.params;
    const client = await prisma.client.findUnique({
      where: { id },
      include: {
        platforms: { include: { platform: true }, orderBy: { platform: { sortOrder: "asc" } } },
        conversions: {
          include: { platformNames: { include: { platform: true } } },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        },
      },
    });
    if (!client) return jsonError(404, "Client not found");

    return Response.json({
      client: {
        id: client.id,
        name: client.name,
        clientType: client.clientType,
        accountLead: client.accountLead,
        website: client.website,
        secondaryDomains: parseDomains(client.secondaryDomains),
        notes: client.notes,
        status: client.status,
        serverSideStatus: client.serverSideStatus,
        createdAt: client.createdAt,
        updatedAt: client.updatedAt,
        platforms: client.platforms.map((p) => ({
          id: p.platform.id,
          name: p.platform.name,
          slug: p.platform.slug,
          category: p.platform.category,
          notes: p.notes,
        })),
        conversions: client.conversions.map((c) => ({
          id: c.id,
          canonicalName: c.canonicalName,
          description: c.description,
          isPrimary: c.isPrimary,
          inMetaBundle: c.inMetaBundle,
          status: c.status,
          sortOrder: c.sortOrder,
          updatedAt: c.updatedAt,
          platformNames: c.platformNames.map((pn) => ({
            platformId: pn.platformId,
            platformSlug: pn.platform.slug,
            platformName: pn.platformName,
            setupStage: pn.setupStage,
            notes: pn.notes,
          })),
        })),
      },
    });
  } catch (e) {
    return handleRouteError(e);
  }
}

export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/clients/[id]">) {
  try {
    const { id } = await ctx.params;
    const actor = await getActor(req);
    const body = clientUpdateSchema.parse(await req.json());

    const existing = await prisma.client.findUnique({ where: { id } });
    if (!existing) return jsonError(404, "Client not found");

    if (body.name && body.name !== existing.name) {
      const dupe = await prisma.client.findFirst({ where: { name: body.name, NOT: { id } } });
      if (dupe) return jsonError(409, `A client named "${body.name}" already exists.`);
    }

    const data: Record<string, unknown> = {};
    if (body.name !== undefined) data.name = body.name;
    if (body.clientType !== undefined) data.clientType = body.clientType;
    if (body.accountLead !== undefined) data.accountLead = body.accountLead;
    if (body.website !== undefined) data.website = body.website || null;
    if (body.notes !== undefined) data.notes = body.notes || null;
    if (body.status !== undefined) data.status = body.status;
    if (body.serverSideStatus !== undefined) data.serverSideStatus = body.serverSideStatus;
    if (body.secondaryDomains !== undefined)
      data.secondaryDomains = JSON.stringify(body.secondaryDomains);

    const changes = diffFields(
      { ...existing },
      data,
      ["name", "clientType", "accountLead", "website", "notes", "status", "serverSideStatus", "secondaryDomains"]
    );

    const action =
      body.status === "archived" && existing.status !== "archived"
        ? "archive"
        : body.status === "active" && existing.status === "archived"
          ? "restore"
          : "update";

    const client = await prisma.$transaction(async (tx) => {
      const updated = await tx.client.update({ where: { id }, data });
      if (Object.keys(changes).length > 0) {
        await logAudit(tx, {
          entityType: "client",
          entityId: id,
          clientId: id,
          action,
          changes,
          actor,
        });
      }
      return updated;
    });

    return Response.json({ client });
  } catch (e) {
    return handleRouteError(e);
  }
}
