import { prisma } from "@/lib/db";
import { handleRouteError } from "@/lib/api";

/**
 * The global setup queue: everything requested but not yet live, grouped by
 * whose move it is — data team (GTM) or dept heads (platform) — plus clients
 * whose server-side tracking is still pending.
 */
export async function GET() {
  try {
    const [pendingNames, serverSidePending, liveCount] = await Promise.all([
      prisma.conversionPlatformName.findMany({
        where: {
          setupStage: { in: ["requested", "gtm_done"] },
          conversion: { status: { not: "archived" }, client: { status: "active" } },
        },
        include: {
          platform: { select: { name: true, slug: true } },
          conversion: {
            select: {
              id: true,
              canonicalName: true,
              status: true,
              client: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { updatedAt: "asc" },
      }),
      prisma.client.findMany({
        where: { serverSideStatus: "pending", status: "active" },
        select: { id: true, name: true, accountLead: true, clientType: true },
        orderBy: { name: "asc" },
      }),
      prisma.conversionPlatformName.count({
        where: {
          setupStage: "live",
          conversion: { status: { not: "archived" }, client: { status: "active" } },
        },
      }),
    ]);

    const toItem = (pn: (typeof pendingNames)[number]) => ({
      clientId: pn.conversion.client.id,
      clientName: pn.conversion.client.name,
      conversionId: pn.conversion.id,
      canonicalName: pn.conversion.canonicalName,
      conversionStatus: pn.conversion.status,
      platformId: pn.platformId,
      platformName: pn.platformName,
      platform: pn.platform,
      updatedAt: pn.updatedAt,
    });

    return Response.json({
      gtmQueue: pendingNames.filter((pn) => pn.setupStage === "requested").map(toItem),
      platformQueue: pendingNames.filter((pn) => pn.setupStage === "gtm_done").map(toItem),
      serverSidePending,
      liveCount,
    });
  } catch (e) {
    return handleRouteError(e);
  }
}
