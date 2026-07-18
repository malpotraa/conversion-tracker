"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { ArrowRight, GitCommitHorizontal } from "lucide-react";
import { api } from "@/lib/client-api";
import type { AuditEntry } from "@/lib/types";
import { cn, displayValue, relativeTime } from "@/lib/utils";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/bits";

const ACTION_TONES: Record<string, string> = {
  create: "text-success",
  import: "text-success",
  update: "text-ink",
  archive: "text-danger",
  restore: "text-warning",
  delete: "text-danger",
};

const ENTITY_LABELS: Record<string, string> = {
  client: "client",
  conversion: "conversion",
  platformName: "platform name",
  clientPlatform: "platform",
  platform: "platform",
};

export function AuditDrawer({
  open,
  onOpenChange,
  clientId,
  clientName,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  clientId: string;
  clientName: string;
}) {
  const [entries, setEntries] = useState<AuditEntry[] | null>(null);

  useEffect(() => {
    if (!open) return;
    setEntries(null);
    api<{ entries: AuditEntry[] }>(`/api/audit?clientId=${clientId}&limit=100`).then((r) => setEntries(r.entries));
  }, [open, clientId]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent title="History" description={`Every change to ${clientName}, newest first.`}>
        {entries === null ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-20" />
            ))}
          </div>
        ) : entries.length === 0 ? (
          <p className="py-10 text-center text-[13px] text-faint">No changes recorded yet.</p>
        ) : (
          <ol className="relative space-y-4 before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-px before:bg-edge">
            {entries.map((e, i) => (
              <motion.li
                key={e.id}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: Math.min(i * 0.035, 0.5), duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="relative pl-7"
              >
                <span className="absolute left-0 top-1 grid h-5 w-5 place-items-center rounded-full border border-edge-strong bg-raised">
                  <GitCommitHorizontal size={11} className="text-muted" />
                </span>
                <div className="rounded-xl border border-edge bg-raised/50 px-3.5 py-2.5">
                  <p className="text-[13px] leading-snug">
                    <span className="font-semibold text-ink">{e.actor}</span>{" "}
                    <span className={cn("font-medium", ACTION_TONES[e.action] ?? "text-ink")}>
                      {e.action === "create" ? "created" : e.action === "delete" ? "removed" : `${e.action}d`}
                    </span>{" "}
                    <span className="text-muted">{ENTITY_LABELS[e.entityType] ?? e.entityType}</span>
                  </p>
                  {Object.keys(e.changes).length > 0 && (
                    <ul className="mt-1.5 space-y-1">
                      {Object.entries(e.changes).map(([field, ch]) => (
                        <li key={field} className="flex flex-wrap items-center gap-x-1.5 text-[12px]">
                          <span className="text-faint">{field}:</span>
                          <span className="font-mono text-muted line-through decoration-danger/50">
                            {displayValue(ch.from)}
                          </span>
                          <ArrowRight size={10} className="text-faint" />
                          <span className="font-mono text-ink">{displayValue(ch.to)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-1.5 text-[11px] text-faint">{relativeTime(e.createdAt)}</p>
                </div>
              </motion.li>
            ))}
          </ol>
        )}
      </SheetContent>
    </Sheet>
  );
}
