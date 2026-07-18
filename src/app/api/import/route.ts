import { NextRequest } from "next/server";
import Papa from "papaparse";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getActor, handleRouteError, jsonError } from "@/lib/api";
import { validateCanonicalName } from "@/lib/validation";
import { logAudit } from "@/lib/audit";

const importSchema = z.object({
  csv: z.string().min(1),
  dryRun: z.boolean().default(false),
});

const TRUTHY = new Set(["true", "yes", "1", "y", "x"]);

type Row = Record<string, string>;

export async function POST(req: NextRequest) {
  try {
    const actor = await getActor(req);
    const { csv, dryRun } = importSchema.parse(await req.json());

    const parsed = Papa.parse<Row>(csv, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim().toLowerCase().replace(/\s+/g, "_"),
    });
    if (parsed.errors.length > 0 && parsed.data.length === 0) {
      return jsonError(422, `Could not parse CSV: ${parsed.errors[0].message}`);
    }

    const required = ["client", "canonical_name"];
    const headers = parsed.meta.fields ?? [];
    for (const r of required) {
      if (!headers.includes(r)) return jsonError(422, `CSV is missing the required column "${r}".`);
    }

    const platforms = await prisma.platform.findMany();
    // Column "<slug with - as _>_name" maps to a platform, e.g. google_ads_name -> google-ads
    const platformCols = platforms
      .map((p) => ({ platform: p, col: `${p.slug.replace(/-/g, "_")}_name` }))
      .filter((pc) => headers.includes(pc.col));

    const warnings: string[] = [];
    const summary = { clientsCreated: 0, conversionsCreated: 0, conversionsUpdated: 0, rows: parsed.data.length };
    const pendingNewClients = new Set<string>();

    const run = async () => {
      for (const [i, row] of parsed.data.entries()) {
        const rowNo = i + 2; // header is row 1
        const clientName = row.client?.trim();
        const canonical = row.canonical_name?.trim();
        if (!clientName || !canonical) {
          warnings.push(`Row ${rowNo}: missing client or canonical_name — skipped.`);
          continue;
        }

        const nameErrors = validateCanonicalName(canonical);
        if (nameErrors.length > 0) {
          warnings.push(`Row ${rowNo}: "${canonical}" breaks naming rules (${nameErrors.join(" ")}) — imported anyway.`);
        }

        if (dryRun) {
          const client = await prisma.client.findUnique({ where: { name: clientName } });
          if (!client) {
            if (!pendingNewClients.has(clientName)) {
              pendingNewClients.add(clientName);
              summary.clientsCreated++;
            }
            summary.conversionsCreated++;
          } else {
            const existing = await prisma.conversion.findUnique({
              where: { clientId_canonicalName: { clientId: client.id, canonicalName: canonical } },
            });
            if (existing) summary.conversionsUpdated++;
            else summary.conversionsCreated++;
          }
          continue;
        }

        await prisma.$transaction(async (tx) => {
          let client = await tx.client.findUnique({ where: { name: clientName } });
          if (!client) {
            client = await tx.client.create({
              data: {
                name: clientName,
                clientType: row.client_type?.trim() || "Lead Gen",
                accountLead: row.account_lead?.trim() || "Unassigned",
                notes: row.client_notes?.trim() || null,
              },
            });
            summary.clientsCreated++;
            await logAudit(tx, {
              entityType: "client",
              entityId: client.id,
              clientId: client.id,
              action: "import",
              changes: { name: { from: null, to: client.name } },
              actor,
            });
          }

          const existing = await tx.conversion.findUnique({
            where: { clientId_canonicalName: { clientId: client.id, canonicalName: canonical } },
          });

          const isPrimary = TRUTHY.has((row.is_primary ?? "").trim().toLowerCase());
          const inMetaBundle = TRUTHY.has((row.in_meta_bundle ?? "").trim().toLowerCase());

          let conversionId: string;
          if (existing) {
            await tx.conversion.update({
              where: { id: existing.id },
              data: { isPrimary, inMetaBundle, description: row.notes?.trim() || existing.description },
            });
            conversionId = existing.id;
            summary.conversionsUpdated++;
          } else {
            const count = await tx.conversion.count({ where: { clientId: client.id } });
            const created = await tx.conversion.create({
              data: {
                clientId: client.id,
                canonicalName: canonical,
                isPrimary,
                inMetaBundle,
                description: row.notes?.trim() || null,
                sortOrder: count,
              },
            });
            conversionId = created.id;
            summary.conversionsCreated++;
            await logAudit(tx, {
              entityType: "conversion",
              entityId: created.id,
              clientId: client.id,
              action: "import",
              changes: { canonicalName: { from: null, to: canonical } },
              actor,
            });
          }

          for (const pc of platformCols) {
            const value = row[pc.col]?.trim();
            if (!value) continue;
            await tx.clientPlatform.upsert({
              where: { clientId_platformId: { clientId: client.id, platformId: pc.platform.id } },
              update: {},
              create: { clientId: client.id, platformId: pc.platform.id },
            });
            // Sheet-imported names describe existing setups, so they land as "live".
            await tx.conversionPlatformName.upsert({
              where: { conversionId_platformId: { conversionId, platformId: pc.platform.id } },
              update: { platformName: value },
              create: { conversionId, platformId: pc.platform.id, platformName: value, setupStage: "live" },
            });
          }
        });
      }
    };

    await run();

    return Response.json({
      ...summary,
      dryRun,
      warnings,
      platformColumnsDetected: platformCols.map((pc) => pc.platform.name),
    });
  } catch (e) {
    return handleRouteError(e);
  }
}
