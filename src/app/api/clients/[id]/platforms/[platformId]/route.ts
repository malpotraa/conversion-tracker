import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getActor, handleRouteError, jsonError } from "@/lib/api";
import { logAudit } from "@/lib/audit";

export async function DELETE(
  req: NextRequest,
  ctx: RouteContext<"/api/clients/[id]/platforms/[platformId]">
) {
  try {
    const { id, platformId } = await ctx.params;
    const actor = await getActor(req);

    const link = await prisma.clientPlatform.findUnique({
      where: { clientId_platformId: { clientId: id, platformId } },
      include: { platform: true },
    });
    if (!link) return jsonError(404, "Platform is not attached to this client");

    const blockers = await prisma.conversionPlatformName.findMany({
      where: { platformId, conversion: { clientId: id } },
      include: { conversion: { select: { id: true, canonicalName: true } } },
    });
    if (blockers.length > 0) {
      return jsonError(
        409,
        `${link.platform.name} still has conversion names attached. Remove or archive them first.`,
        {
          blockers: blockers.map((b) => ({
            conversionId: b.conversion.id,
            canonicalName: b.conversion.canonicalName,
            platformName: b.platformName,
          })),
        }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.clientPlatform.delete({
        where: { clientId_platformId: { clientId: id, platformId } },
      });
      await logAudit(tx, {
        entityType: "clientPlatform",
        entityId: platformId,
        clientId: id,
        action: "delete",
        changes: { platform: { from: link.platform.name, to: null } },
        actor,
      });
    });

    return Response.json({ ok: true });
  } catch (e) {
    return handleRouteError(e);
  }
}
