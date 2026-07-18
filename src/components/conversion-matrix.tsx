"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Archive, Crosshair, Plus, Star } from "lucide-react";
import type { ClientDetail, ConversionDetail, PlatformFull } from "@/lib/types";
import { cn } from "@/lib/utils";
import { platformColor } from "@/lib/platform-meta";
import { STAGE_META } from "@/lib/stage-meta";
import { Button } from "@/components/ui/button";
import { Badge, StatusBadge } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/bits";
import { Tooltip } from "@/components/ui/tooltip";
import { ConversionDrawer } from "@/components/conversion-drawer";

/**
 * Quiet per-conversion pipeline summary: a 3px sliver split live/GTM/requested.
 * Hidden when everything is live so finished rows stay clean.
 */
function StageSliver({ platformNames }: { platformNames: ConversionDetail["platformNames"] }) {
  const counts = { live: 0, gtm_done: 0, requested: 0 };
  for (const pn of platformNames) counts[pn.setupStage] = (counts[pn.setupStage] ?? 0) + 1;
  const pending = counts.requested + counts.gtm_done;
  if (platformNames.length === 0 || pending === 0) return null;
  const parts = [
    counts.live && `${counts.live} live`,
    counts.gtm_done && `${counts.gtm_done} in GTM (dept head next)`,
    counts.requested && `${counts.requested} requested (data team next)`,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <Tooltip content={parts}>
      <span className="flex h-[3px] w-9 shrink-0 overflow-hidden rounded-full bg-overlay">
        {counts.live > 0 && <span style={{ flex: counts.live }} className="bg-success/70" />}
        {counts.gtm_done > 0 && <span style={{ flex: counts.gtm_done }} className="bg-accent/80" />}
        {counts.requested > 0 && <span style={{ flex: counts.requested }} className="bg-warning/70" />}
      </span>
    </Tooltip>
  );
}

export function ConversionMatrix({
  client,
  allPlatforms,
  onChanged,
  highlightId,
}: {
  client: ClientDetail;
  allPlatforms: PlatformFull[];
  onChanged: () => void;
  highlightId: string | null;
}) {
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<ConversionDetail | null>(null);
  const [creating, setCreating] = useState(false);
  const highlightRef = useRef<HTMLDivElement | null>(null);

  const conversions = useMemo(() => {
    const live = client.conversions.filter((c) => c.status !== "archived");
    const archived = client.conversions.filter((c) => c.status === "archived");
    return showArchived || (highlightId && archived.some((c) => c.id === highlightId))
      ? [...live, ...archived]
      : live;
  }, [client.conversions, showArchived, highlightId]);

  const archivedCount = client.conversions.filter((c) => c.status === "archived").length;

  useEffect(() => {
    if (highlightId && highlightRef.current) {
      highlightRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [highlightId, client.id]);

  const gridCols = `minmax(240px, 1.6fr) repeat(${client.platforms.length}, minmax(150px, 1fr)) 110px`;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <h2 className="font-display text-lg font-bold tracking-tight">Conversions</h2>
          <span className="text-[12.5px] text-faint">
            canonical name → what each platform calls it
          </span>
        </div>
        <div className="flex items-center gap-2">
          {archivedCount > 0 && (
            <button
              onClick={() => setShowArchived((v) => !v)}
              className={cn(
                "flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12.5px] font-medium transition-all duration-200 cursor-pointer",
                showArchived
                  ? "border-warning/40 bg-warning-dim text-warning"
                  : "border-edge text-faint hover:text-muted hover:border-edge-strong"
              )}
            >
              <Archive size={12} />
              {archivedCount} archived
            </button>
          )}
          <Button variant="primary" size="sm" onClick={() => setCreating(true)}>
            <Plus size={14} />
            Add conversion
          </Button>
        </div>
      </div>

      {client.conversions.length === 0 ? (
        <EmptyState
          icon={<Crosshair />}
          title="No conversions yet"
          body="Add the first conversion — the canonical name from your naming convention, plus what it's called on each platform. Naming a platform the client doesn't use yet adds it automatically."
          action={
            <Button variant="primary" size="sm" onClick={() => setCreating(true)}>
              <Plus size={14} /> Add conversion
            </Button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-edge bg-surface/60">
          <div className="min-w-fit">
            {/* Column headers */}
            <div className="grid gap-3 border-b border-edge px-5 py-3" style={{ gridTemplateColumns: gridCols }}>
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-faint">
                Canonical name
              </span>
              {client.platforms.map((p) => (
                <span key={p.id} className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: platformColor(p.slug) }}>
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: platformColor(p.slug), boxShadow: `0 0 6px ${platformColor(p.slug)}` }} />
                  {p.name}
                </span>
              ))}
              <span className="text-right text-[10.5px] font-semibold uppercase tracking-[0.14em] text-faint">
                Status
              </span>
            </div>

            <AnimatePresence initial={false}>
              <motion.div layout>
                {conversions.map((conv, i) => {
                  const highlighted = conv.id === highlightId;
                  return (
                    <motion.div
                      key={conv.id}
                      ref={highlighted ? highlightRef : undefined}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={
                        highlighted
                          ? {
                              opacity: 1,
                              y: 0,
                              backgroundColor: [
                                "rgba(255,109,77,0.22)",
                                "rgba(255,109,77,0.22)",
                                "rgba(255,109,77,0)",
                              ],
                            }
                          : { opacity: 1, y: 0 }
                      }
                      exit={{ opacity: 0, scale: 0.98 }}
                      transition={
                        highlighted
                          ? { duration: 2.4, times: [0, 0.55, 1], delay: 0.4 }
                          : { duration: 0.35, delay: Math.min(i * 0.04, 0.35), ease: [0.16, 1, 0.3, 1] }
                      }
                      onClick={() => setEditing(conv)}
                      className={cn(
                        "row-sheen grid cursor-pointer gap-3 border-b border-edge px-5 py-3 transition-colors duration-150 last:border-0",
                        conv.status === "archived" && "opacity-45 saturate-50"
                      )}
                      style={{ gridTemplateColumns: gridCols }}
                    >
                      {/* Canonical cell */}
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-mono text-[13.5px] font-medium text-ink">
                          {conv.canonicalName}
                        </span>
                        {conv.isPrimary && (
                          <Tooltip content="Primary conversion">
                            <Star size={12} className="shrink-0 text-accent" fill="currentColor" />
                          </Tooltip>
                        )}
                        {conv.inMetaBundle && (
                          <Tooltip content="Part of the GTM Meta bundle — feeds the bundled primary conversion on social ad platforms">
                            <span>
                              <Badge tone="accent">M</Badge>
                            </span>
                          </Tooltip>
                        )}
                      </span>

                      {/* Platform name cells */}
                      {client.platforms.map((p) => {
                        const pn = conv.platformNames.find((x) => x.platformId === p.id);
                        if (!pn) {
                          return (
                            <span key={p.id} className="flex items-center text-[13px] text-faint/60 transition-colors group-hover:text-faint">
                              —
                            </span>
                          );
                        }
                        const diverges =
                          pn.platformName.toLowerCase() !== conv.canonicalName.toLowerCase();
                        const stage = STAGE_META[pn.setupStage] ?? STAGE_META.live;
                        return (
                          <span key={p.id} className="flex min-w-0 items-center gap-1.5">
                            <span
                              className={cn(
                                "truncate font-mono text-[12.5px]",
                                pn.setupStage === "live" ? "text-ink/90" : "text-faint"
                              )}
                            >
                              {pn.platformName}
                            </span>
                            {pn.setupStage !== "live" && (
                              <Tooltip content={`${stage.waitingOn}${pn.notes ? ` — ${pn.notes}` : ""}`}>
                                <span>
                                  <Badge tone={stage.tone} className="!px-1 !py-0">
                                    {stage.short}
                                  </Badge>
                                </span>
                              </Tooltip>
                            )}
                            {pn.setupStage === "live" && diverges && (
                              <Tooltip content={`Differs from the canonical name — historical setup on ${p.name}`}>
                                <span
                                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                                  style={{ background: "color-mix(in srgb, var(--p-ga4) 70%, transparent)" }}
                                />
                              </Tooltip>
                            )}
                          </span>
                        );
                      })}

                      {/* Status cell */}
                      <span className="flex items-center justify-end gap-2">
                        <StageSliver platformNames={conv.platformNames} />
                        <StatusBadge status={conv.status} />
                      </span>
                    </motion.div>
                  );
                })}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* Legend */}
      {client.conversions.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[11.5px] text-faint">
          <span className="inline-flex items-center gap-1.5">
            <Star size={10} className="text-accent" fill="currentColor" /> primary
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Badge tone="accent" className="!px-1 !py-0">M</Badge> in Meta bundle
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: "color-mix(in srgb, var(--p-ga4) 70%, transparent)" }}
            />{" "}
            name differs from canonical
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Badge tone="warning" className="!px-1 !py-0">REQ</Badge> waiting on data team (GTM)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Badge tone="accent" className="!px-1 !py-0">GTM</Badge> in GTM, waiting on dept head
          </span>
        </div>
      )}

      <ConversionDrawer
        key={editing?.id ?? (creating ? "new" : "closed")}
        open={creating || editing !== null}
        onOpenChange={(o) => {
          if (!o) {
            setCreating(false);
            setEditing(null);
          }
        }}
        client={client}
        allPlatforms={allPlatforms}
        conversion={editing}
        onSaved={() => {
          setCreating(false);
          setEditing(null);
          onChanged();
        }}
      />
    </div>
  );
}
