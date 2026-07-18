import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { handleRouteError } from "@/lib/api";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const clientId = sp.get("clientId");
    const limit = Math.min(Number(sp.get("limit") ?? 50), 200);

    const entries = await prisma.auditLog.findMany({
      where: clientId ? { clientId } : {},
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    return Response.json({
      entries: entries.map((e) => ({
        id: e.id,
        entityType: e.entityType,
        entityId: e.entityId,
        clientId: e.clientId,
        action: e.action,
        changes: JSON.parse(e.changes),
        actor: e.actor,
        createdAt: e.createdAt,
      })),
    });
  } catch (e) {
    return handleRouteError(e);
  }
}
