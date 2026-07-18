import type { Prisma } from "@prisma/client";

export type FieldDiff = Record<string, { from: unknown; to: unknown }>;

/** Field-level diff between two plain objects, restricted to the given keys. */
export function diffFields(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  fields: string[]
): FieldDiff {
  const changes: FieldDiff = {};
  for (const f of fields) {
    if (!(f in after)) continue;
    const from = before[f] ?? null;
    const to = after[f] ?? null;
    if (JSON.stringify(from) !== JSON.stringify(to)) changes[f] = { from, to };
  }
  return changes;
}

export async function logAudit(
  tx: Prisma.TransactionClient,
  entry: {
    entityType: "client" | "conversion" | "platformName" | "clientPlatform" | "platform";
    entityId: string;
    clientId?: string | null;
    action: "create" | "update" | "archive" | "restore" | "delete" | "import";
    changes?: FieldDiff | Record<string, unknown>;
    actor: string;
  }
) {
  await tx.auditLog.create({
    data: {
      entityType: entry.entityType,
      entityId: entry.entityId,
      clientId: entry.clientId ?? null,
      action: entry.action,
      changes: JSON.stringify(entry.changes ?? {}),
      actor: entry.actor,
    },
  });
}
