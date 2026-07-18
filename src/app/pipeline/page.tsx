"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowUpRight, CheckCircle2, ListChecks, Server, Workflow } from "lucide-react";
import { api } from "@/lib/client-api";
import type { PipelineItem, PipelineResponse } from "@/lib/types";
import { cn, relativeTime } from "@/lib/utils";
import { platformColor } from "@/lib/platform-meta";
import { Badge, PlatformChip } from "@/components/ui/chip";
import { EmptyState, Skeleton } from "@/components/ui/bits";

export default function PipelinePage() {
  const [data, setData] = useState<PipelineResponse | null>(null);

  useEffect(() => {
    api<PipelineResponse>("/api/pipeline").then(setData);
  }, []);

  if (!data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
    );
  }

  const byPlatform = new Map<string, PipelineItem[]>();
  for (const item of data.platformQueue) {
    const list = byPlatform.get(item.platform.name) ?? [];
    list.push(item);
    byPlatform.set(item.platform.name, list);
  }

  const allClear =
    data.gtmQueue.length === 0 && data.platformQueue.length === 0 && data.serverSidePending.length === 0;

  return (
    <div>
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="mb-7 flex flex-wrap items-end justify-between gap-4"
      >
        <div>
          <h1 className="font-display text-[34px] font-bold leading-tight tracking-tight">Setup queue</h1>
          <p className="mt-1 text-[14px] text-muted">
            Strategist requests → data team builds it in GTM → dept head creates it on the platform.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <QueuePill label="for data team" value={data.gtmQueue.length} tone="warning" />
          <QueuePill label="for dept heads" value={data.platformQueue.length} tone="accent" />
          <QueuePill label="live" value={data.liveCount} tone="success" />
        </div>
      </motion.div>

      {allClear ? (
        <EmptyState
          icon={<CheckCircle2 />}
          title="Nothing pending"
          body="Every requested conversion is live and no server-side setups are waiting. New requests from the conversion drawer land here."
        />
      ) : (
        <div className="space-y-8">
          {/* Data team queue */}
          <QueueSection
            icon={<Workflow size={16} />}
            title="Data team — build in GTM"
            subtitle="Requested by strategy; create the tags in Google Tag Manager, then mark the row GTM in the conversion drawer."
            count={data.gtmQueue.length}
            tone="warning"
          >
            {data.gtmQueue.length === 0 ? (
              <ClearNote text="Nothing waiting on the data team." />
            ) : (
              <ItemTable items={data.gtmQueue} />
            )}
          </QueueSection>

          {/* Dept heads queue, grouped per platform */}
          <QueueSection
            icon={<ListChecks size={16} />}
            title="Dept heads — create on platform"
            subtitle="Built in GTM; create the conversion inside the platform, then mark the row LIVE."
            count={data.platformQueue.length}
            tone="accent"
          >
            {data.platformQueue.length === 0 ? (
              <ClearNote text="Nothing waiting on dept heads." />
            ) : (
              <div className="space-y-5">
                {[...byPlatform.entries()].map(([platformName, items]) => (
                  <div key={platformName}>
                    <div className="mb-2 flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{
                          background: platformColor(items[0].platform.slug),
                          boxShadow: `0 0 8px ${platformColor(items[0].platform.slug)}`,
                        }}
                      />
                      <span className="text-[12.5px] font-semibold" style={{ color: platformColor(items[0].platform.slug) }}>
                        {platformName}
                      </span>
                      <span className="text-[11.5px] text-faint">{items.length} to create</span>
                    </div>
                    <ItemTable items={items} hidePlatform />
                  </div>
                ))}
              </div>
            )}
          </QueueSection>

          {/* Server-side tracking */}
          <QueueSection
            icon={<Server size={16} />}
            title="Server-side tracking — pending setup"
            subtitle="Flagged by strategy at client creation; once running, the data team sets the client to “set up” (Edit client)."
            count={data.serverSidePending.length}
            tone="warning"
          >
            {data.serverSidePending.length === 0 ? (
              <ClearNote text="No server-side setups pending." />
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {data.serverSidePending.map((c) => (
                  <Link
                    key={c.id}
                    href={`/clients/${c.id}`}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-edge bg-surface/60 px-4 py-3 transition-colors hover:border-edge-strong"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-display text-[14.5px] font-semibold text-ink group-hover:text-accent-bright transition-colors">
                        {c.name}
                      </span>
                      <span className="text-[12px] text-faint">
                        {c.clientType} · {c.accountLead}
                      </span>
                    </span>
                    <Badge tone="warning">pending</Badge>
                  </Link>
                ))}
              </div>
            )}
          </QueueSection>
        </div>
      )}
    </div>
  );
}

function QueuePill({ label, value, tone }: { label: string; value: number; tone: "warning" | "accent" | "success" }) {
  const cls = {
    warning: "border-warning/30 bg-warning-dim text-warning",
    accent: "border-accent/30 bg-accent-dim text-accent",
    success: "border-success/30 bg-success-dim text-success",
  }[tone];
  return (
    <div className={cn("flex items-baseline gap-1.5 rounded-xl border px-3.5 py-2", cls)}>
      <span className="font-display text-xl font-bold tabular-nums">{value}</span>
      <span className="text-[11px] font-medium uppercase tracking-wider opacity-80">{label}</span>
    </div>
  );
}

function QueueSection({
  icon,
  title,
  subtitle,
  count,
  tone,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  count: number;
  tone: "warning" | "accent";
  children: React.ReactNode;
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="mb-1 flex items-center gap-2">
        <span className={tone === "warning" ? "text-warning" : "text-accent"}>{icon}</span>
        <h2 className="font-display text-lg font-bold tracking-tight">{title}</h2>
        {count > 0 && <Badge tone={tone}>{count}</Badge>}
      </div>
      <p className="mb-3 text-[12.5px] text-faint">{subtitle}</p>
      {children}
    </motion.section>
  );
}

function ClearNote({ text }: { text: string }) {
  return (
    <p className="rounded-xl border border-dashed border-edge px-4 py-4 text-[13px] text-faint">
      <CheckCircle2 size={13} className="mr-1.5 inline text-success" />
      {text}
    </p>
  );
}

function ItemTable({ items, hidePlatform }: { items: PipelineItem[]; hidePlatform?: boolean }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-edge bg-surface/60">
      {items.map((item) => (
        <Link
          key={`${item.conversionId}-${item.platformId}`}
          href={`/clients/${item.clientId}?highlight=${item.conversionId}`}
          className="row-sheen group grid grid-cols-1 gap-2 border-b border-edge px-4 py-2.5 transition-colors duration-150 last:border-0 md:grid-cols-[minmax(180px,1.2fr)_minmax(200px,1.4fr)_minmax(140px,1fr)_minmax(160px,1.2fr)_90px] md:items-center md:gap-3"
        >
          <span className="truncate text-[13px] text-muted">{item.clientName}</span>
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="truncate font-mono text-[13px] font-medium text-ink group-hover:text-accent-bright transition-colors">
              {item.canonicalName}
            </span>
            <ArrowUpRight
              size={12}
              className="shrink-0 text-faint opacity-0 transition-opacity duration-150 group-hover:opacity-100"
            />
          </span>
          {hidePlatform ? (
            <span />
          ) : (
            <span>
              <PlatformChip slug={item.platform.slug} name={item.platform.name} size="sm" />
            </span>
          )}
          <span className="truncate font-mono text-[12.5px] text-muted">{item.platformName}</span>
          <span className="text-[11.5px] text-faint md:text-right">{relativeTime(item.updatedAt)}</span>
        </Link>
      ))}
    </div>
  );
}
