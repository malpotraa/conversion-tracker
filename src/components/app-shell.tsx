"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { Activity, FileUp, Layers, ListChecks, LogOut, UserRound } from "lucide-react";
import * as Popover from "@radix-ui/react-popover";
import { cn } from "@/lib/utils";
import { useActor } from "@/components/actor-context";
import { CommandSearch } from "@/components/command-search";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Input, Label } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const NAV = [
  { href: "/", label: "Clients", icon: Activity },
  { href: "/pipeline", label: "Setup queue", icon: ListChecks },
  { href: "/platforms", label: "Platforms", icon: Layers },
  { href: "/import", label: "Import / Export", icon: FileUp },
];

type SessionUser = { email: string; name: string | null };

export function AppShell({
  children,
  sessionUser,
}: {
  children: React.ReactNode;
  sessionUser?: SessionUser | null;
}) {
  const pathname = usePathname();
  const [queueCount, setQueueCount] = useState(0);

  // Quiet pending-work signal on the Setup queue nav item; refreshed per navigation.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/pipeline")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j && !cancelled)
          setQueueCount(
            (j.gtmQueue?.length ?? 0) + (j.platformQueue?.length ?? 0) + (j.serverSidePending?.length ?? 0)
          );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  return (
    <TooltipProvider>
      <header className="sticky top-0 z-40 border-b border-edge bg-bg/75 backdrop-blur-xl">
        <div className="mx-auto flex h-15 max-w-7xl items-center gap-5 px-5">
          <Link href="/" className="flex items-center gap-2.5 group shrink-0">
            <motion.span
              whileHover={{ rotate: 90 }}
              transition={{ type: "spring", stiffness: 260, damping: 18 }}
              className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-[#1a0d08] shadow-[0_2px_16px_rgba(255,109,77,0.35)]"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M2 12L6 6L9 9.5L14 3" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="14" cy="3" r="1.8" fill="currentColor" />
              </svg>
            </motion.span>
            <span className="font-display text-[17px] font-bold tracking-tight">
              Conversion Tracking
            </span>
          </Link>

          <nav className="flex items-center gap-1">
            {NAV.map((item) => {
              const active =
                item.href === "/" ? pathname === "/" || pathname.startsWith("/clients") : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "relative flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13.5px] font-medium transition-colors duration-200",
                    active ? "text-ink" : "text-muted hover:text-ink"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-pill"
                      className="absolute inset-0 rounded-lg bg-raised border border-edge"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    />
                  )}
                  <item.icon size={14} className="relative" />
                  <span className="relative hidden md:inline">{item.label}</span>
                  {item.href === "/pipeline" && queueCount > 0 && (
                    <span className="relative rounded-full bg-accent-dim px-1.5 py-px text-[10px] font-bold tabular-nums text-accent">
                      {queueCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2.5">
            <CommandSearch />
            {sessionUser ? <UserChip user={sessionUser} /> : <ActorPicker />}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-7">{children}</main>
    </TooltipProvider>
  );
}

/** Signed-in Google user — the audit trail actor. Click to sign out. */
function UserChip({ user }: { user: SessionUser }) {
  const label = user.name || user.email;
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          className={cn(
            "flex items-center gap-2 rounded-lg border border-edge px-2.5 py-1.5 text-[13px] font-medium cursor-pointer",
            "text-muted transition-all duration-200 hover:border-edge-strong hover:bg-raised hover:text-ink"
          )}
        >
          <span className="grid h-5.5 w-5.5 place-items-center rounded-full bg-accent-dim text-[10px] font-bold text-accent">
            {label.slice(0, 1).toUpperCase()}
          </span>
          <span className="hidden max-w-36 truncate sm:inline">{label}</span>
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={8}
          align="end"
          className="anim-dialog z-50 w-64 rounded-xl border border-edge-strong bg-raised p-4 shadow-[0_16px_48px_rgba(0,0,0,0.5)]"
        >
          <p className="truncate text-[13.5px] font-medium text-ink">{user.name ?? user.email}</p>
          <p className="mb-3 truncate text-[12px] text-faint">{user.email}</p>
          <a
            href="/api/auth/signout"
            className="inline-flex items-center gap-1.5 rounded-lg border border-edge px-2.5 py-1.5 text-[12.5px] font-medium text-muted transition-all hover:border-edge-strong hover:text-ink"
          >
            <LogOut size={13} />
            Sign out
          </a>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function ActorPicker() {
  const { actor, setActor } = useActor();
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(false);

  return (
    <Popover.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setDraft(actor === "Unknown" ? "" : actor);
      }}
    >
      <Popover.Trigger asChild>
        <button
          className={cn(
            "flex items-center gap-2 rounded-lg border border-edge px-2.5 py-1.5 text-[13px] font-medium cursor-pointer",
            "transition-all duration-200 hover:border-edge-strong hover:bg-raised",
            actor === "Unknown" ? "text-warning" : "text-muted hover:text-ink"
          )}
        >
          <span
            className={cn(
              "grid h-5.5 w-5.5 place-items-center rounded-full text-[10px] font-bold",
              actor === "Unknown" ? "bg-warning-dim text-warning" : "bg-accent-dim text-accent"
            )}
          >
            {actor === "Unknown" ? <UserRound size={11} /> : actor.slice(0, 1).toUpperCase()}
          </span>
          <span className="hidden sm:inline max-w-24 truncate">{actor === "Unknown" ? "Who's editing?" : actor}</span>
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={8}
          align="end"
          className="anim-dialog z-50 w-64 rounded-xl border border-edge-strong bg-raised p-4 shadow-[0_16px_48px_rgba(0,0,0,0.5)]"
        >
          <Label htmlFor="actor-name">Your name</Label>
          <p className="mb-2 text-[12px] leading-relaxed text-muted">
            Recorded in the change history so the team knows who edited what.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setActor(draft);
              setOpen(false);
            }}
            className="flex gap-2"
          >
            <Input
              id="actor-name"
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="e.g. Hannah"
            />
            <Button type="submit" variant="primary" size="sm" className="h-9.5">
              Save
            </Button>
          </form>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
