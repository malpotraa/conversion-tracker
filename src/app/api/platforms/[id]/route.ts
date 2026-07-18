import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getActor, handleRouteError, jsonError } from "@/lib/api";
import { logAudit } from "@/lib/audit";

const platformUpdateSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  category: z.enum(["ad_platform", "analytics", "call_tracking", "other"]).optional(),
});

export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/platforms/[id]">) {
  try {
    const { id } = await ctx.params;
    const actor = await getActor(req);
    const body = platformUpdateSchema.parse(await req.json());

    const existing = await prisma.platform.findUnique({ where: { id } });
    if (!existing) return jsonError(404, "Platform not found");
    if (existing.isBuiltIn && body.name && body.name !== existing.name)
      return jsonError(422, "Built-in platforms cannot be renamed.");

    const platform = await prisma.$transaction(async (tx) => {
      const updated = await tx.platform.update({
        where: { id },
        data: { ...(body.name ? { name: body.name } : {}), ...(body.category ? { category: body.category } : {}) },
      });
      await logAudit(tx, {
        entityType: "platform",
        entityId: id,
        action: "update",
        changes: body.name ? { name: { from: existing.name, to: body.name } } : {},
        actor,
      });
      return updated;
    });

    return Response.json({ platform });
  } catch (e) {
    return handleRouteError(e);
  }
}

export async function DELETE(req: NextRequest, ctx: RouteContext<"/api/platforms/[id]">) {
  try {
    const { id } = await ctx.params;
    const actor = await getActor(req);

    const existing = await prisma.platform.findUnique({
      where: { id },
      include: { _count: { select: { clientPlatforms: true, conversionPlatformNames: true } } },
    });
    if (!existing) return jsonError(404, "Platform not found");
    if (existing.isBuiltIn) return jsonError(422, "Built-in platforms cannot be deleted.");
    if (existing._count.clientPlatforms > 0 || existing._count.conversionPlatformNames > 0)
      return jsonError(409, `"${existing.name}" is in use by clients or conversions and cannot be deleted.`);

    await prisma.$transaction(async (tx) => {
      await tx.platform.delete({ where: { id } });
      await logAudit(tx, {
        entityType: "platform",
        entityId: id,
        action: "delete",
        changes: { name: { from: existing.name, to: null } },
        actor,
      });
    });

    return Response.json({ ok: true });
  } catch (e) {
    return handleRouteError(e);
  }
}
