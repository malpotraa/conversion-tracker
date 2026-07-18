"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { Check, CircleAlert, Copy, Info, Plus, Star } from "lucide-react";
import { api, ApiError } from "@/lib/client-api";
import type { ClientDetail, ConversionDetail, PlatformFull, SetupStage } from "@/lib/types";
import { cn } from "@/lib/utils";
import { platformColor } from "@/lib/platform-meta";
import { STAGE_META, STAGE_ORDER } from "@/lib/stage-meta";
import { CANONICAL_MAX, validateCanonicalName, validatePlatformName } from "@/lib/validation";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/bits";

// `included` = this conversion should be set up on the platform. A blank name on
// an included platform defaults to the canonical name at save time.
type NameState = { included: boolean; platformName: string; setupStage: SetupStage; notes: string };

const EMPTY_NAME: NameState = { included: false, platformName: "", setupStage: "requested", notes: "" };

const STAGE_ACTIVE_CLS: Record<SetupStage, string> = {
  requested: "bg-warning-dim text-warning",
  gtm_done: "bg-accent-dim text-accent",
  live: "bg-success-dim text-success",
};

export function ConversionDrawer({
  open,
  onOpenChange,
  client,
  allPlatforms,
  conversion,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  client: ClientDetail;
  allPlatforms: PlatformFull[];
  conversion: ConversionDetail | null;
  onSaved: () => void;
}) {
  const isNew = conversion === null;
  const [canonical, setCanonical] = useState(conversion?.canonicalName ?? "");
  const [description, setDescription] = useState(conversion?.description ?? "");
  const [isPrimary, setIsPrimary] = useState(conversion?.isPrimary ?? false);
  const [inMetaBundle, setInMetaBundle] = useState(conversion?.inMetaBundle ?? false);
  const [status, setStatus] = useState(conversion?.status ?? "active");
  const [names, setNames] = useState<Record<string, NameState>>(() => {
    const m: Record<string, NameState> = {};
    for (const p of client.platforms) {
      const existing = conversion?.platformNames.find((x) => x.platformId === p.id);
      m[p.id] = {
        // New conversions start requested on every client platform; uncheck to narrow.
        included: conversion === null ? true : !!existing,
        platformName: existing?.platformName ?? "",
        setupStage: existing?.setupStage ?? "requested",
        notes: existing?.notes ?? "",
      };
    }
    return m;
  });
  const [saving, setSaving] = useState(false);
  const [touched, setTouched] = useState(false);

  // Platforms not yet on this client — still mappable; saving a name adds the platform.
  const extraPlatforms = useMemo(
    () => allPlatforms.filter((p) => !client.platforms.some((cp) => cp.id === p.id)),
    [allPlatforms, client.platforms]
  );
  const extraIncluded = extraPlatforms.filter((p) => names[p.id]?.included);
  const includedCount = [...client.platforms, ...extraPlatforms].filter((p) => names[p.id]?.included).length;

  const canonicalErrors = useMemo(() => validateCanonicalName(canonical), [canonical]);
  const dupe = useMemo(
    () =>
      client.conversions.some(
        (c) => c.id !== conversion?.id && c.canonicalName.toLowerCase() === canonical.trim().toLowerCase()
      ),
    [client.conversions, conversion?.id, canonical]
  );
  const blocked = canonicalErrors.length > 0 || dupe;

  const setName = (platformId: string, patch: Partial<NameState>) =>
    setNames((prev) => {
      const base = prev[platformId] ?? EMPTY_NAME;
      return { ...prev, [platformId]: { ...base, ...patch } };
    });

  const setAllClientPlatforms = (included: boolean) =>
    setNames((prev) => {
      const next = { ...prev };
      for (const p of client.platforms) next[p.id] = { ...(prev[p.id] ?? EMPTY_NAME), included };
      if (!included) for (const p of extraPlatforms) if (next[p.id]) next[p.id] = { ...next[p.id], included: false };
      return next;
    });

  const save = async () => {
    setTouched(true);
    if (blocked) return;
    setSaving(true);
    const payload = {
      canonicalName: canonical.trim(),
      description: description.trim() || null,
      isPrimary,
      inMetaBundle,
      status,
      // Client platforms always sent (excluded -> empty name -> mapping cleared);
      // platforms not yet on the client only when included — the API adds them to
      // the client. A blank name on an included platform falls back to canonical.
      platformNames: [...client.platforms, ...extraIncluded].map((p) => {
        const st = names[p.id] ?? EMPTY_NAME;
        return {
          platformId: p.id,
          platformName: st.included ? st.platformName.trim() || canonical.trim() : "",
          setupStage: st.setupStage,
          notes: st.notes.trim() || null,
        };
      }),
    };
    try {
      if (conversion === null) {
        await api(`/api/clients/${client.id}/conversions`, { method: "POST", body: JSON.stringify(payload) });
        toast.success(`${payload.canonicalName} added`);
      } else {
        await api(`/api/conversions/${conversion.id}`, { method: "PATCH", body: JSON.stringify(payload) });
        toast.success(`${payload.canonicalName} saved`);
      }
      onSaved();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Could not save conversion.");
    } finally {
      setSaving(false);
    }
  };

  const count = canonical.length;

  const renderPlatformRow = (p: { id: string; name: string; slug: string }, i: number, onClient: boolean) => {
    const st = names[p.id] ?? EMPTY_NAME;
    const check = validatePlatformName(p.slug, st.platformName.trim());
    const color = platformColor(p.slug);
    const hadMapping = !!conversion?.platformNames.some((x) => x.platformId === p.id);
    return (
      <motion.div
        key={p.id}
        initial={{ opacity: 0, x: 14 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.05 + i * 0.05, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className={cn(
          "rounded-xl border border-edge bg-raised/40 p-3.5",
          !st.included && "py-2.5 opacity-60 transition-opacity duration-200 hover:opacity-90"
        )}
        style={{ borderLeftColor: "color-mix(in srgb, " + color + " 55%, transparent)", borderLeftWidth: 3 }}
      >
        <div className={cn("flex items-center justify-between", st.included && "mb-2")}>
          <button
            type="button"
            onClick={() => setName(p.id, { included: !st.included })}
            className="group/inc flex cursor-pointer items-center gap-2.5"
            aria-pressed={st.included}
            title={st.included ? `Don't set up on ${p.name}` : `Set up on ${p.name}`}
          >
            <span
              className={cn(
                "grid h-4 w-4 place-items-center rounded-[5px] border transition-all duration-150",
                st.included
                  ? "border-transparent bg-accent text-[#1a0d08]"
                  : "border-edge-strong bg-surface/60 text-transparent group-hover/inc:border-accent/50"
              )}
            >
              <Check size={11} strokeWidth={3} />
            </span>
            <span className="flex items-center gap-1.5 text-[12px] font-semibold" style={{ color }}>
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: color, boxShadow: `0 0 6px ${color}` }} />
              {p.name}
            </span>
            {!st.included && (
              <span className="text-[11px] text-faint">
                {hadMapping ? "mapping will be removed on save" : "not set up here"}
              </span>
            )}
          </button>
          {st.included && (
            <div
              className="flex items-center rounded-lg border border-edge bg-surface/60 p-0.5"
              role="radiogroup"
              aria-label={`Setup stage on ${p.name}`}
            >
              {STAGE_ORDER.map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={st.setupStage === s}
                  onClick={() => setName(p.id, { setupStage: s })}
                  title={STAGE_META[s].waitingOn}
                  className={cn(
                    "rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider transition-all duration-150 cursor-pointer",
                    st.setupStage === s ? STAGE_ACTIVE_CLS[s] : "text-faint hover:text-muted"
                  )}
                >
                  {STAGE_META[s].short}
                </button>
              ))}
            </div>
          )}
        </div>
        {st.included && (
        <div className="flex gap-2">
          <Input
            value={st.platformName}
            onChange={(e) => setName(p.id, { platformName: e.target.value })}
            placeholder={canonical.trim() ? `Defaults to “${canonical.trim()}”` : `Name on ${p.name}`}
            className="h-9 font-mono text-[12.5px]"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9"
            title="Copy canonical name"
            onClick={() => setName(p.id, { platformName: canonical.trim() })}
            disabled={!canonical.trim()}
          >
            <Copy size={13} />
          </Button>
        </div>
        )}
        <AnimatePresence>
          {check.messages.length > 0 && (
            <motion.ul
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              {check.messages.map((m) => (
                <li
                  key={m}
                  className={cn(
                    "mt-1.5 flex items-start gap-1.5 text-[12px]",
                    check.level === "warn" ? "text-warning" : "text-muted"
                  )}
                >
                  {check.level === "warn" ? (
                    <CircleAlert size={12} className="mt-0.5 shrink-0" />
                  ) : (
                    <Info size={12} className="mt-0.5 shrink-0" />
                  )}
                  {m}
                </li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>
        {!onClient && st.included && (
          <p className="mt-1.5 flex items-start gap-1.5 text-[12px] text-accent">
            <Plus size={12} className="mt-0.5 shrink-0" />
            Saving adds {p.name} to this client&apos;s platforms.
          </p>
        )}
        {st.included && st.platformName.trim() && (
          <Input
            value={st.notes}
            onChange={(e) => setName(p.id, { notes: e.target.value })}
            placeholder="Notes (e.g. legacy name, do not rename)"
            className="mt-2 h-8 border-transparent bg-transparent px-1 text-[12px] text-muted hover:border-edge focus:bg-surface"
          />
        )}
      </motion.div>
    );
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        title={
          conversion === null ? (
            "New conversion"
          ) : (
            <span className="font-mono text-[16px]">{conversion.canonicalName}</span>
          )
        }
        description={isNew ? "One canonical name, mapped to each platform." : "Edit names, flags and status."}
      >
        <div className="space-y-6 pb-4">
          {/* Canonical name */}
          <section>
            <div className="flex items-baseline justify-between">
              <Label htmlFor="cd-canonical">Canonical name</Label>
              <span
                className={cn(
                  "font-mono text-[11px] tabular-nums",
                  count > CANONICAL_MAX ? "text-danger" : count > CANONICAL_MAX - 5 ? "text-warning" : "text-faint"
                )}
              >
                {count}/{CANONICAL_MAX}
              </span>
            </div>
            <Input
              id="cd-canonical"
              autoFocus={isNew}
              value={canonical}
              onChange={(e) => setCanonical(e.target.value)}
              onBlur={() => setTouched(true)}
              placeholder="e.g. contact_form_submission"
              className={cn("font-mono", touched && blocked && "border-danger/60 focus:border-danger/60")}
            />
            <AnimatePresence>
              {touched && (canonicalErrors.length > 0 || dupe) && (
                <motion.ul
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  {canonicalErrors.map((e) => (
                    <li key={e} className="mt-1.5 flex items-start gap-1.5 text-[12.5px] text-danger">
                      <CircleAlert size={13} className="mt-0.5 shrink-0" />
                      {e}
                    </li>
                  ))}
                  {dupe && (
                    <li className="mt-1.5 flex items-start gap-1.5 text-[12.5px] text-danger">
                      <CircleAlert size={13} className="mt-0.5 shrink-0" />
                      This client already has a conversion with this name.
                    </li>
                  )}
                </motion.ul>
              )}
            </AnimatePresence>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-faint">
              Sheet convention: max {CANONICAL_MAX} characters, letters/numbers/underscores/spaces only.
            </p>
          </section>

          {/* Flags */}
          <section className="rounded-xl border border-edge bg-raised/60 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Star size={15} className={isPrimary ? "text-accent" : "text-faint"} fill={isPrimary ? "currentColor" : "none"} />
                <div>
                  <p className="text-[13.5px] font-medium text-ink">Primary conversion</p>
                  <p className="text-[11.5px] text-faint">The headline result this client optimizes toward.</p>
                </div>
              </div>
              <Switch checked={isPrimary} onCheckedChange={setIsPrimary} />
            </div>
            <div className="mt-3.5 flex items-center justify-between border-t border-edge pt-3.5">
              <div className="flex items-center gap-2.5">
                <span
                  className={cn(
                    "grid h-[15px] w-[15px] place-items-center rounded-[4px] text-[9px] font-bold",
                    inMetaBundle ? "bg-accent text-[#1a0d08]" : "bg-overlay text-faint"
                  )}
                >
                  M
                </span>
                <div>
                  <p className="text-[13.5px] font-medium text-ink">In Meta bundle (GTM)</p>
                  <p className="text-[11.5px] text-faint">
                    Bundled in GTM for social ad platforms — optimization &amp; total reporting.
                  </p>
                </div>
              </div>
              <Switch checked={inMetaBundle} onCheckedChange={setInMetaBundle} />
            </div>
          </section>

          {/* Status */}
          <section>
            <Label>Status</Label>
            <Select
              value={status}
              onValueChange={setStatus}
              options={[
                { value: "planned", label: "Planned — not built yet" },
                { value: "active", label: "Active — live and tracking" },
                { value: "paused", label: "Paused" },
                { value: "archived", label: "Archived — hidden by default" },
              ]}
              className="w-full"
            />
          </section>

          {/* Platform names */}
          <section>
            <div className="flex items-baseline justify-between">
              <Label>Set up on</Label>
              {client.platforms.length > 0 && (
                <span className="flex items-center gap-2 text-[11.5px]">
                  <button
                    type="button"
                    onClick={() => setAllClientPlatforms(true)}
                    className="cursor-pointer font-medium text-muted transition-colors hover:text-accent"
                  >
                    All platforms
                  </button>
                  <span className="text-faint">·</span>
                  <button
                    type="button"
                    onClick={() => setAllClientPlatforms(false)}
                    className="cursor-pointer font-medium text-muted transition-colors hover:text-accent"
                  >
                    None
                  </button>
                </span>
              )}
            </div>
            {client.platforms.length === 0 && (
              <p className="mb-3 rounded-xl border border-dashed border-edge-strong px-4 py-3 text-[12.5px] leading-relaxed text-faint">
                This client has no platforms yet — check any platform below and it is added to the client
                automatically when you save.
              </p>
            )}
            {client.platforms.length > 0 && (
              <div className="space-y-3">{client.platforms.map((p, i) => renderPlatformRow(p, i, true))}</div>
            )}
            {extraPlatforms.length > 0 && (
              <div className={cn(client.platforms.length > 0 && "mt-4")}>
                {client.platforms.length > 0 && (
                  <p className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-faint">
                    Not on this client yet — checking one adds it
                  </p>
                )}
                <div className="space-y-3">
                  {extraPlatforms.map((p, i) => renderPlatformRow(p, client.platforms.length + i, false))}
                </div>
              </div>
            )}
            <p className="mt-2 text-[11.5px] leading-relaxed text-faint">
              <span className="text-warning">REQ</span> requested (data team builds it in GTM) →{" "}
              <span className="text-accent">GTM</span> built in GTM (dept head creates it on the platform) →{" "}
              <span className="text-success">LIVE</span> tracking live. Platform rule violations are warnings only —
              historical names that break today&apos;s rules can still be stored.
            </p>
          </section>

          {/* Description */}
          <section>
            <Label htmlFor="cd-desc">Description</Label>
            <Textarea
              id="cd-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What fires this conversion? Any setup caveats?"
            />
          </section>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 -mx-6 flex items-center justify-between gap-3 border-t border-edge bg-surface/95 px-6 py-4 backdrop-blur">
          <span className="text-[12px] text-faint">
            {includedCount > 0 && `${includedCount} platform${includedCount === 1 ? "" : "s"} selected`}
            {extraIncluded.length > 0 && (
              <span className="text-accent">
                {" "}
                · {extraIncluded.length} new for this client
              </span>
            )}
          </span>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={save} disabled={saving || (touched && blocked)}>
              {saving && <Spinner className="text-[#1a0d08]" />}
              {isNew ? "Add conversion" : "Save changes"}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
