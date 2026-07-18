"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Archive, ArrowUpRight, Plus, Search, Star, Telescope } from "lucide-react";
import { api } from "@/lib/client-api";
import type { ClientsResponse } from "@/lib/types";
import { cn, relativeTime } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { PlatformChip, Badge } from "@/components/ui/chip";
import { EmptyState, Skeleton } from "@/components/ui/bits";
import { Tooltip } from "@/components/ui/tooltip";
import { NewClientDialog } from "@/components/new-client-dialog";

export default function ClientsPage() {
  const [data, setData] = useState<ClientsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [lead, setLead] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const load = useCallback(async (params: { search: string; type: string; lead: string; archived: boolean }) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set("search", params.search);
    if (params.type) qs.set("type", params.type);
    if (params.lead) qs.set("lead", params.lead);
    if (params.archived) qs.set("includeArchived", "true");
    const r = await api<ClientsResponse>(`/api/clients?${qs}`);
    setData(r);
    setLoading(false);
  }, []);

  useEffect(() => {
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      load({ search, type, lead, archived: showArchived });
    }, search ? 250 : 0);
    return () => clearTimeout(debounceRef.current);
  }, [search, type, lead, showArchived, load]);

  return (
    <div>
      {/* Hero */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="mb-7 flex flex-wrap items-end justify-between gap-4"
      >
        <div>
          <h1 className="font-display text-[34px] font-bold leading-tight tracking-tight">Clients</h1>
          <p className="mt-1 text-[14px] text-muted">
            Every conversion, one canonical name — mapped to what each platform actually calls it.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <StatPill label="clients" value={data?.clients.length ?? 0} />
        </div>
      </motion.div>

      {/* Filter bar */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
        className="mb-4 flex flex-wrap items-center gap-2.5"
      >
        <div className="relative min-w-56 flex-1 max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search clients…"
            className="pl-8.5"
          />
        </div>
        <Select value={type} onValueChange={setType} allLabel="All types" placeholder="Type"
          options={(data?.clientTypes ?? []).map((t) => ({ value: t, label: t }))} />
        <Select value={lead} onValueChange={setLead} allLabel="All leads" placeholder="Account lead"
          options={(data?.accountLeads ?? []).map((l) => ({ value: l, label: l }))} />
        <button
          onClick={() => setShowArchived((v) => !v)}
          className={cn(
            "flex h-9.5 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium transition-all duration-200 cursor-pointer",
            showArchived
              ? "border-warning/40 bg-warning-dim text-warning"
              : "border-edge text-faint hover:text-muted hover:border-edge-strong"
          )}
        >
          <Archive size={13} />
          Archived
        </button>
        <div className="ml-auto">
          <Button variant="primary" onClick={() => setNewOpen(true)}>
            <Plus size={15} />
            New client
          </Button>
        </div>
      </motion.div>

      {/* Table */}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : data && data.clients.length === 0 ? (
        <EmptyState
          icon={<Telescope />}
          title={search || type || lead ? "No clients match those filters" : "No clients yet"}
          body={
            search || type || lead
              ? "Try clearing the search or filters."
              : "Add your first client to start mapping conversion names across platforms."
          }
          action={
            !search && !type && !lead ? (
              <Button variant="primary" onClick={() => setNewOpen(true)}>
                <Plus size={15} /> New client
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-edge bg-surface/60">
          <div className="hidden grid-cols-[minmax(220px,2fr)_repeat(2,minmax(100px,1fr))_minmax(160px,1.4fr)_repeat(2,88px)_100px] gap-3 border-b border-edge px-5 py-2.5 md:grid">
            {["Client", "Type", "Lead", "Platforms", "Convs", "Primary", "Updated"].map((h) => (
              <span
                key={h}
                className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-faint last:text-right [&:nth-child(5)]:text-center [&:nth-child(6)]:text-center"
              >
                {h}
              </span>
            ))}
          </div>
          <AnimatePresence initial={false}>
            <motion.ul layout>
              {data!.clients.map((c, i) => (
                <motion.li
                  key={c.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.4, delay: Math.min(i * 0.045, 0.4), ease: [0.16, 1, 0.3, 1] }}
                >
                  <Link
                    href={`/clients/${c.id}`}
                    className={cn(
                      "row-sheen group grid grid-cols-1 gap-2 border-b border-edge px-5 py-3.5 transition-colors duration-200 last:border-0",
                      "md:grid-cols-[minmax(220px,2fr)_repeat(2,minmax(100px,1fr))_minmax(160px,1.4fr)_repeat(2,88px)_100px] md:items-center md:gap-3",
                      c.status === "archived" && "opacity-45 saturate-50"
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate font-display text-[15.5px] font-semibold tracking-tight text-ink group-hover:text-accent-bright transition-colors duration-200">
                        {c.name}
                      </span>
                      {c.status === "archived" && <Badge tone="danger">archived</Badge>}
                      <ArrowUpRight
                        size={14}
                        className="shrink-0 -translate-x-1 translate-y-1 text-faint opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:translate-y-0 group-hover:opacity-100"
                      />
                    </span>
                    <span className="text-[13px] text-muted">{c.clientType}</span>
                    <span className="text-[13px] text-muted">{c.accountLead}</span>
                    <span className="flex flex-wrap gap-1.5">
                      {c.platforms.length === 0 ? (
                        <span className="text-[12px] italic text-faint">none yet</span>
                      ) : (
                        c.platforms.map((p) => <PlatformChip key={p.id} slug={p.slug} name={p.name} size="sm" />)
                      )}
                    </span>
                    <span className="font-mono text-[13.5px] text-muted md:text-center">{c.conversionCount}</span>
                    <span className="md:text-center">
                      {c.primaryCount > 0 ? (
                        <Tooltip content={`${c.primaryCount} primary conversion${c.primaryCount > 1 ? "s" : ""}`}>
                          <span className="inline-flex items-center gap-1 font-mono text-[13.5px] text-accent">
                            <Star size={11} fill="currentColor" />
                            {c.primaryCount}
                          </span>
                        </Tooltip>
                      ) : (
                        <span className="font-mono text-[13.5px] text-faint">—</span>
                      )}
                    </span>
                    <span className="text-[12px] text-faint md:text-right">{relativeTime(c.updatedAt)}</span>
                  </Link>
                </motion.li>
              ))}
            </motion.ul>
          </AnimatePresence>
        </div>
      )}

      <NewClientDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        existingTypes={data?.clientTypes ?? []}
        onCreated={() => load({ search, type, lead, archived: showArchived })}
      />
    </div>
  );
}

function StatPill({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div
      className={cn(
        "flex items-baseline gap-1.5 rounded-xl border px-3.5 py-2",
        accent ? "border-accent/30 bg-accent-dim" : "border-edge bg-surface/70"
      )}
    >
      <motion.span
        key={value}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className={cn("font-display text-xl font-bold tabular-nums", accent ? "text-accent text-glow-accent" : "text-ink")}
      >
        {value}
      </motion.span>
      <span className="text-[11px] font-medium uppercase tracking-wider text-faint">{label}</span>
    </div>
  );
}
