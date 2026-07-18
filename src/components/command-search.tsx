"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "motion/react";
import { CornerDownLeft, Search, Target, UsersRound } from "lucide-react";
import { api } from "@/lib/client-api";
import type { SearchResults } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Kbd, Spinner } from "@/components/ui/bits";
import { platformColor } from "@/lib/platform-meta";

type FlatItem =
  | { kind: "client"; id: string; href: string; title: string; sub: string }
  | {
      kind: "conversion";
      id: string;
      href: string;
      title: string;
      sub: string;
      aliases: Array<{ platform: string; platformSlug: string; name: string }>;
    };

export function CommandSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open) {
      setQ("");
      setResults(null);
      setActive(0);
    }
  }, [open]);

  useEffect(() => {
    clearTimeout(debounceRef.current);
    if (q.trim().length < 2) {
      setResults(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const r = await api<SearchResults>(`/api/search?q=${encodeURIComponent(q.trim())}`);
        setResults(r);
        setActive(0);
      } catch {
        setResults(null);
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => clearTimeout(debounceRef.current);
  }, [q]);

  const items = useMemo<FlatItem[]>(() => {
    if (!results) return [];
    return [
      ...results.clients.map((c) => ({
        kind: "client" as const,
        id: c.id,
        href: `/clients/${c.id}`,
        title: c.name,
        sub: `${c.clientType} · ${c.accountLead}`,
      })),
      ...results.conversions.map((c) => ({
        kind: "conversion" as const,
        id: c.id,
        href: `/clients/${c.client.id}?highlight=${c.id}`,
        title: c.canonicalName,
        sub: c.client.name,
        aliases: c.matchedAliases,
      })),
    ];
  }, [results]);

  const go = useCallback(
    (item: FlatItem) => {
      setOpen(false);
      router.push(item.href);
    },
    [router]
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, items.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && items[active]) {
      e.preventDefault();
      go(items[active]);
    }
  };

  const clientCount = results?.clients.length ?? 0;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger asChild>
        <button
          className={cn(
            "flex h-9 w-40 items-center gap-2 rounded-lg border border-edge bg-surface px-3 text-[13px] text-faint cursor-pointer",
            "transition-all duration-200 hover:border-edge-strong hover:text-muted sm:w-56"
          )}
        >
          <Search size={13} />
          <span className="flex-1 text-left">Search anything…</span>
          <Kbd>⌘K</Kbd>
        </button>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="anim-overlay overlay-blur fixed inset-0 z-50" />
        <DialogPrimitive.Content
          className="anim-dialog fixed left-1/2 top-[12vh] z-50 w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border border-edge-strong bg-surface shadow-[0_32px_100px_rgba(0,0,0,0.7)]"
          onKeyDown={onKeyDown}
        >
          <DialogPrimitive.Title className="sr-only">Search</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            Search clients, conversions, and platform names
          </DialogPrimitive.Description>
          <div className="flex items-center gap-3 border-b border-edge px-4">
            <Search size={16} className="text-muted shrink-0" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Client, conversion, or what it's called on any platform…"
              className="h-13 w-full bg-transparent text-[15px] text-ink placeholder:text-faint outline-none"
            />
            {loading && <Spinner />}
          </div>

          <div className="max-h-[46vh] overflow-y-auto p-2">
            {q.trim().length < 2 ? (
              <Hint>
                Type at least 2 characters. Searches client names, canonical conversion names, <em>and</em> what
                conversions are called inside Meta, Google Ads, GA4…
              </Hint>
            ) : !loading && items.length === 0 ? (
              <Hint>No matches for “{q}”.</Hint>
            ) : (
              <AnimatePresence mode="popLayout">
                {items.length > 0 && (
                  <motion.ul
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                  >
                    {results!.clients.length > 0 && <GroupLabel>Clients</GroupLabel>}
                    {results!.clients.map((c, i) => (
                      <Row key={c.id} active={active === i} onClick={() => go(items[i])} onHover={() => setActive(i)}>
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-accent-dim text-accent">
                          <UsersRound size={13} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px] font-medium text-ink">{c.name}</span>
                          <span className="block truncate text-[12px] text-muted">
                            {c.clientType} · {c.accountLead}
                          </span>
                        </span>
                        {active === i && <CornerDownLeft size={13} className="text-faint shrink-0" />}
                      </Row>
                    ))}

                    {results!.conversions.length > 0 && <GroupLabel>Conversions</GroupLabel>}
                    {results!.conversions.map((c, j) => {
                      const i = clientCount + j;
                      return (
                        <Row key={c.id} active={active === i} onClick={() => go(items[i])} onHover={() => setActive(i)}>
                          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-success-dim text-success">
                            <Target size={13} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-mono text-[13px] text-ink">{c.canonicalName}</span>
                            <span className="block truncate text-[12px] text-muted">
                              {c.client.name}
                              {c.matchedAliases.map((a) => (
                                <span key={a.platform}>
                                  {" · "}
                                  <span style={{ color: platformColor(a.platformSlug) }}>
                                    {a.platform}: “{a.name}”
                                  </span>
                                </span>
                              ))}
                            </span>
                          </span>
                          {active === i && <CornerDownLeft size={13} className="text-faint shrink-0" />}
                        </Row>
                      );
                    })}
                  </motion.ul>
                )}
              </AnimatePresence>
            )}
          </div>

          <div className="flex items-center gap-3 border-t border-edge px-4 py-2.5 text-[11px] text-faint">
            <span className="flex items-center gap-1">
              <Kbd>↑↓</Kbd> navigate
            </span>
            <span className="flex items-center gap-1">
              <Kbd>↵</Kbd> open
            </span>
            <span className="flex items-center gap-1">
              <Kbd>esc</Kbd> close
            </span>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function GroupLabel({ children }: { children: React.ReactNode }) {
  return (
    <li className="px-2.5 pb-1 pt-3 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-faint first:pt-1.5">
      {children}
    </li>
  );
}

function Row({
  children,
  active,
  onClick,
  onHover,
}: {
  children: React.ReactNode;
  active: boolean;
  onClick: () => void;
  onHover: () => void;
}) {
  return (
    <li>
      <button
        onClick={onClick}
        onMouseMove={onHover}
        className={cn(
          "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors duration-100 cursor-pointer",
          active ? "bg-raised" : "hover:bg-raised/60"
        )}
      >
        {children}
      </button>
    </li>
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return <p className="px-3 py-6 text-center text-[13px] leading-relaxed text-faint">{children}</p>;
}
