import Papa from "papaparse";
import { prisma } from "@/lib/db";
import { handleRouteError } from "@/lib/api";

export async function GET() {
  try {
    const [platforms, clients] = await Promise.all([
      prisma.platform.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.client.findMany({
        include: {
          conversions: {
            include: { platformNames: true },
            orderBy: { sortOrder: "asc" },
          },
        },
        orderBy: { name: "asc" },
      }),
    ]);

    const rows: Record<string, string>[] = [];
    for (const client of clients) {
      for (const conv of client.conversions) {
        const row: Record<string, string> = {
          client: client.name,
          client_type: client.clientType,
          account_lead: client.accountLead,
          canonical_name: conv.canonicalName,
          status: conv.status,
          is_primary: conv.isPrimary ? "TRUE" : "FALSE",
          in_meta_bundle: conv.inMetaBundle ? "TRUE" : "FALSE",
          notes: conv.description ?? "",
        };
        for (const p of platforms) {
          const pn = conv.platformNames.find((x) => x.platformId === p.id);
          row[`${p.slug.replace(/-/g, "_")}_name`] = pn?.platformName ?? "";
        }
        rows.push(row);
      }
    }

    const csv = Papa.unparse(rows);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="conversion-tracking-export.csv"`,
      },
    });
  } catch (e) {
    return handleRouteError(e);
  }
}
