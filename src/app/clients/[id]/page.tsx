"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { toast } from "sonner";
import {
  Archive,
  ArchiveRestore,
  ChevronLeft,
  Globe,
  History,
  Pencil,
  Plus,
} from "lucide-react";
import * as Popover from "@radix-ui/react-popover";
import { api, ApiError } from "@/lib/client-api";
import type { ClientDetail, PlatformFull } from "@/lib/types";
import { cn } from "@/lib/utils";
import { platformColor } from "@/lib/platform-meta";
import { SERVER_SIDE_META } from "@/lib/stage-meta";
import { Button } from "@/components/ui/button";
import { Badge, PlatformChip } from "@/components/ui/chip";
import { Skeleton } from "@/components/ui/bits";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ConversionMatrix } from "@/components/conversion-matrix";
import { AuditDrawer } from "@/components/audit-drawer";
import { EditClientDialog } from "@/components/edit-client-dialog";

export default function ClientPage(props: PageProps<"/clients/[id]">) {
  const { id } = use(props.params);
  const [client, setClient] = useState<ClientDetail | null>(null);
  const [allPlatforms, setAllPlatforms] = useState<PlatformFull[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [blockedRemoval, setBlockedRemoval] = useState<{
    platformName: string;
    blockers: Array<{ canonicalName: string; platformName: string }>;
  } | null>(null);

  useEffect(() => {
    const h = new URLSearchParams(window.location.search).get("highlight");
    if (h) setHighlight(h);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [c, p] = await Promise.all([
        api<{ client: ClientDetail }>(`/api/clients/${id}`),
        api<{ platforms: PlatformFull[] }>(`/api/platforms`),
      ]);
      setClient(c.client);
      setAllPlatforms(p.platforms);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setNotFound(true);
    }
  }, [id]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (notFound) {
    return (
      <div className="py-20 text-center">
        <p className="font-display text-xl font-semibold">Client not found</p>
        <Link href="/" className="mt-2 inline-block text-sm text-accent hover:underline">
          Back to clients
        </Link>
      </div>
    );
  }

  if (!client) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-36" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  const archived = client.status === "archived";

  const setArchived = async (toArchived: boolean) => {
    try {
      await api(`/api/clients/${client.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: toArchived ? "archived" : "active" }),
      });
      toast.success(toArchived ? `${client.name} archived` : `${client.name} restored`);
      refresh();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Update failed.");
    }
  };

  const addPlatform = async (platformId: string) => {
    try {
      await api(`/api/clients/${client.id}/platforms`, {
        method: "POST",
        body: JSON.stringify({ platformId }),
      });
      const p = allPlatforms.find((x) => x.id === platformId);
      toast.success(`${p?.name ?? "Platform"} added`);
      refresh();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Could not add platform.");
    }
  };

  const removePlatform = async (platformId: string) => {
    const p = client.platforms.find((x) => x.id === platformId);
    try {
      await api(`/api/clients/${client.id}/platforms/${platformId}`, { method: "DELETE" });
      toast.success(`${p?.name ?? "Platform"} removed`);
      refresh();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && Array.isArray(e.extra.blockers)) {
        setBlockedRemoval({
          platformName: p?.name ?? "This platform",
          blockers: e.extra.blockers as Array<{ canonicalName: string; platformName: string }>,
        });
      } else {
        toast.error(e instanceof ApiError ? e.message : "Could not remove platform.");
      }
    }
  };

  const available = allPlatforms.filter((p) => !client.platforms.some((cp) => cp.id === p.id));

  return (
    <div>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      >
        <Link
          href="/"
          className="mb-4 inline-flex items-center gap-1 text-[13px] font-medium text-muted transition-colors hover:text-ink"
        >
          <ChevronLeft size={14} />
          All clients
        </Link>

        {/* Header card */}
        <div
          className={cn(
            "relative overflow-hidden rounded-2xl border border-edge bg-surface/70 p-6",
            archived && "opacity-70"
          )}
        >
          <div
            className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full opacity-25"
            style={{ background: "radial-gradient(circle, var(--accent-dim), transparent 65%)" }}
          />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-[28px] font-bold leading-tight tracking-tight">{client.name}</h1>
                {archived && <Badge tone="danger">archived</Badge>}
                {client.serverSideStatus !== "none" && (
                  <Badge
                    tone={SERVER_SIDE_META[client.serverSideStatus].tone}
                    title="Server-side tracking — the data team flips this to “set up” once it's running"
                  >
                    {SERVER_SIDE_META[client.serverSideStatus].label}
                  </Badge>
                )}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px] text-muted">
                <span>
                  <span className="text-faint">Type</span> {client.clientType}
                </span>
                <span>
                  <span className="text-faint">Lead</span> {client.accountLead}
                </span>
                {client.website && (
                  <a
                    href={client.website}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-ink/90 transition-colors hover:text-accent"
                  >
                    <Globe size={12.5} />
                    {client.website.replace(/^https?:\/\//, "")}
                  </a>
                )}
                {client.secondaryDomains.map((d) => (
                  <a
                    key={d}
                    href={d}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-muted transition-colors hover:text-accent"
                  >
                    <Globe size={12.5} className="opacity-60" />
                    {d.replace(/^https?:\/\//, "")}
                  </a>
                ))}
              </div>
              {client.notes && <p className="mt-3 max-w-2xl text-[13.5px] leading-relaxed text-muted">{client.notes}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => setHistoryOpen(true)}>
                <History size={14} />
                History
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setEditOpen(true)}>
                <Pencil size={14} />
                Edit
              </Button>
              <Button
                variant={archived ? "subtle" : "ghost"}
                size="sm"
                onClick={() => setArchived(!archived)}
                className={archived ? "" : "text-faint hover:text-danger"}
              >
                {archived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                {archived ? "Restore" : "Archive"}
              </Button>
            </div>
          </div>

          {/* Platform strip */}
          <div className="relative mt-5 flex flex-wrap items-center gap-2 border-t border-edge pt-4">
            <span className="mr-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-faint">Platforms</span>
            {client.platforms.length === 0 && (
              <span className="text-[13px] italic text-faint">
                None yet — add the platforms this client runs on to start mapping names.
              </span>
            )}
            {client.platforms.map((p, i) => (
              <motion.span
                key={p.id}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.04, type: "spring", stiffness: 380, damping: 24 }}
              >
                <PlatformChip slug={p.slug} name={p.name} onRemove={() => removePlatform(p.id)} />
              </motion.span>
            ))}
            <Popover.Root>
              <Popover.Trigger asChild>
                <button
                  className="inline-flex items-center gap-1 rounded-full border border-dashed border-edge-strong px-2.5 py-1 text-[12.5px] font-medium text-muted transition-all duration-200 hover:border-accent/50 hover:text-accent cursor-pointer"
                  disabled={available.length === 0}
                >
                  <Plus size={12} />
                  Add platform
                </button>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  sideOffset={8}
                  align="start"
                  className="anim-dialog z-50 w-56 rounded-xl border border-edge-strong bg-raised p-1.5 shadow-[0_16px_48px_rgba(0,0,0,0.5)]"
                >
                  {available.length === 0 ? (
                    <p className="px-3 py-3 text-[12.5px] text-faint">All platforms already added.</p>
                  ) : (
                    available.map((p) => (
                      <Popover.Close asChild key={p.id}>
                        <button
                          onClick={() => addPlatform(p.id)}
                          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] text-muted transition-colors hover:bg-overlay hover:text-ink cursor-pointer"
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ background: platformColor(p.slug), boxShadow: `0 0 8px ${platformColor(p.slug)}` }}
                          />
                          {p.name}
                        </button>
                      </Popover.Close>
                    ))
                  )}
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          </div>
        </div>
      </motion.div>

      {/* Conversions matrix */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
        className="mt-6"
      >
        <ConversionMatrix client={client} allPlatforms={allPlatforms} onChanged={refresh} highlightId={highlight} />
      </motion.div>

      <AuditDrawer open={historyOpen} onOpenChange={setHistoryOpen} clientId={client.id} clientName={client.name} />
      <EditClientDialog open={editOpen} onOpenChange={setEditOpen} client={client} onSaved={refresh} />

      {/* Blocked platform removal explainer */}
      <Dialog open={blockedRemoval !== null} onOpenChange={(o) => !o && setBlockedRemoval(null)}>
        {blockedRemoval && (
          <DialogContent
            title={`${blockedRemoval.platformName} is still in use`}
            description="These conversions have names mapped on it. Clear those platform names first, then remove the platform."
          >
            <ul className="max-h-56 space-y-1.5 overflow-y-auto">
              {blockedRemoval.blockers.map((b, i) => (
                <li
                  key={i}
                  className="flex items-center justify-between gap-3 rounded-lg border border-edge bg-raised px-3 py-2"
                >
                  <span className="font-mono text-[13px] text-ink">{b.canonicalName}</span>
                  <span className="truncate text-[12.5px] text-muted">“{b.platformName}”</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex justify-end">
              <Button variant="subtle" onClick={() => setBlockedRemoval(null)}>
                Got it
              </Button>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
