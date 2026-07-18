import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getActor, handleRouteError, jsonError } from "@/lib/api";
import { clientPlatformAddSchema } from "@/lib/schemas";
import { logAudit } from "@/lib/audit";

export async function POST(req: NextRequest, ctx: RouteContext<"/api/clients/[id]/platforms">) {
  try {
    const { id } = await ctx.params;
    const actor = await getActor(req);
    const body = clientPlatformAddSchema.parse(await req.json());

    const client = await prisma.client.findUnique({ where: { id } });
    if (!client) return jsonError(404, "Client not found");
    const platform = await prisma.platform.findUnique({ where: { id: body.platformId } });
    if (!platform) return jsonError(404, "Platform not found");

    const existing = await prisma.clientPlatform.findUnique({
      where: { clientId_platformId: { clientId: id, platformId: body.platformId } },
    });
    if (existing) return jsonError(409, `${platform.name} is already added to this client.`);

    await prisma.$transaction(async (tx) => {
      await tx.clientPlatform.create({
        data: { clientId: id, platformId: body.platformId, notes: body.notes || null },
      });
      await logAudit(tx, {
        entityType: "clientPlatform",
        entityId: body.platformId,
        clientId: id,
        action: "create",
        changes: { platform: { from: null, to: platform.name } },
        actor,
      });
    });

    return Response.json({ ok: true }, { status: 201 });
  } catch (e) {
    return handleRouteError(e);
  }
}
