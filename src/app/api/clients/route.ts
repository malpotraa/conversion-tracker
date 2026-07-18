import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getActor, handleRouteError, jsonError, parseDomains } from "@/lib/api";
import { clientCreateSchema } from "@/lib/schemas";
import { logAudit } from "@/lib/audit";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const search = sp.get("search")?.trim() ?? "";
    const type = sp.get("type")?.trim() ?? "";
    const lead = sp.get("lead")?.trim() ?? "";
    const includeArchived = sp.get("includeArchived") === "true";

    const clients = await prisma.client.findMany({
      where: {
        ...(search ? { name: { contains: search, mode: "insensitive" } } : {}),
        ...(type ? { clientType: type } : {}),
        ...(lead ? { accountLead: lead } : {}),
        ...(includeArchived ? {} : { status: "active" }),
      },
      include: {
        platforms: { include: { platform: true }, orderBy: { platform: { sortOrder: "asc" } } },
        conversions: { select: { isPrimary: true, status: true } },
      },
      orderBy: { name: "asc" },
    });

    const facets = await prisma.client.findMany({
      select: { clientType: true, accountLead: true },
      distinct: ["clientType", "accountLead"],
    });

    return Response.json({
      clients: clients.map((c) => ({
        id: c.id,
        name: c.name,
        clientType: c.clientType,
        accountLead: c.accountLead,
        website: c.website,
        secondaryDomains: parseDomains(c.secondaryDomains),
        status: c.status,
        serverSideStatus: c.serverSideStatus,
        updatedAt: c.updatedAt,
        platforms: c.platforms.map((p) => ({
          id: p.platform.id,
          name: p.platform.name,
          slug: p.platform.slug,
        })),
        conversionCount: c.conversions.filter((x) => x.status !== "archived").length,
        primaryCount: c.conversions.filter((x) => x.isPrimary && x.status !== "archived").length,
      })),
      clientTypes: [...new Set(facets.map((f) => f.clientType))].sort(),
      accountLeads: [...new Set(facets.map((f) => f.accountLead))].sort(),
    });
  } catch (e) {
    return handleRouteError(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await getActor(req);
    const body = clientCreateSchema.parse(await req.json());

    const existing = await prisma.client.findFirst({
      where: { name: body.name },
    });
    if (existing) return jsonError(409, `A client named "${body.name}" already exists.`);

    const client = await prisma.$transaction(async (tx) => {
      const created = await tx.client.create({
        data: {
          name: body.name,
          clientType: body.clientType,
          accountLead: body.accountLead,
          website: body.website || null,
          secondaryDomains: JSON.stringify(body.secondaryDomains),
          notes: body.notes || null,
          serverSideStatus: body.serverSideStatus,
        },
      });
      await logAudit(tx, {
        entityType: "client",
        entityId: created.id,
        clientId: created.id,
        action: "create",
        changes: { name: { from: null, to: created.name } },
        actor,
      });
      return created;
    });

    return Response.json({ client }, { status: 201 });
  } catch (e) {
    return handleRouteError(e);
  }
}
