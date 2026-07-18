import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { handleRouteError } from "@/lib/api";

export async function GET(req: NextRequest) {
  try {
    const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
    if (q.length < 2) return Response.json({ clients: [], conversions: [] });

    const [clients, conversions] = await Promise.all([
      prisma.client.findMany({
        where: { name: { contains: q, mode: "insensitive" } },
        select: { id: true, name: true, clientType: true, accountLead: true, status: true },
        take: 6,
        orderBy: { name: "asc" },
      }),
      prisma.conversion.findMany({
        where: {
          OR: [
            { canonicalName: { contains: q, mode: "insensitive" } },
            { platformNames: { some: { platformName: { contains: q, mode: "insensitive" } } } },
          ],
        },
        include: {
          client: { select: { id: true, name: true } },
          platformNames: { include: { platform: true } },
        },
        take: 10,
        orderBy: { canonicalName: "asc" },
      }),
    ]);

    const ql = q.toLowerCase();
    return Response.json({
      clients,
      conversions: conversions.map((c) => {
        const matchedAliases = c.platformNames
          .filter((pn) => pn.platformName.toLowerCase().includes(ql))
          .map((pn) => ({ platform: pn.platform.name, platformSlug: pn.platform.slug, name: pn.platformName }));
        return {
          id: c.id,
          canonicalName: c.canonicalName,
          status: c.status,
          client: c.client,
          matchedCanonical: c.canonicalName.toLowerCase().includes(ql),
          matchedAliases,
        };
      }),
    });
  } catch (e) {
    return handleRouteError(e);
  }
}
