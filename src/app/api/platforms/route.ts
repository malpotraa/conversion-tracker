import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getActor, handleRouteError, jsonError } from "@/lib/api";
import { platformCreateSchema } from "@/lib/schemas";
import { logAudit } from "@/lib/audit";

export async function GET() {
  try {
    const platforms = await prisma.platform.findMany({
      orderBy: { sortOrder: "asc" },
      include: { _count: { select: { clientPlatforms: true, conversionPlatformNames: true } } },
    });
    return Response.json({
      platforms: platforms.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        category: p.category,
        isBuiltIn: p.isBuiltIn,
        sortOrder: p.sortOrder,
        clientCount: p._count.clientPlatforms,
        nameCount: p._count.conversionPlatformNames,
      })),
    });
  } catch (e) {
    return handleRouteError(e);
  }
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function POST(req: NextRequest) {
  try {
    const actor = await getActor(req);
    const body = platformCreateSchema.parse(await req.json());
    const slug = slugify(body.name);
    if (!slug) return jsonError(422, "Platform name must contain letters or numbers.");

    const dupe = await prisma.platform.findFirst({
      where: { OR: [{ name: body.name }, { slug }] },
    });
    if (dupe) return jsonError(409, `Platform "${body.name}" already exists.`);

    const max = await prisma.platform.aggregate({ _max: { sortOrder: true } });

    const platform = await prisma.$transaction(async (tx) => {
      const created = await tx.platform.create({
        data: {
          name: body.name,
          slug,
          category: body.category,
          isBuiltIn: false,
          sortOrder: (max._max.sortOrder ?? 0) + 1,
        },
      });
      await logAudit(tx, {
        entityType: "platform",
        entityId: created.id,
        action: "create",
        changes: { name: { from: null, to: created.name } },
        actor,
      });
      return created;
    });

    return Response.json({ platform }, { status: 201 });
  } catch (e) {
    return handleRouteError(e);
  }
}
