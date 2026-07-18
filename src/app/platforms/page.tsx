"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { Lock, Plus, Trash2 } from "lucide-react";
import { api, ApiError } from "@/lib/client-api";
import type { PlatformFull } from "@/lib/types";
import { platformColor } from "@/lib/platform-meta";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/bits";
import { Tooltip } from "@/components/ui/tooltip";
import { Dialog, DialogContent } from "@/components/ui/dialog";

const CATEGORY_LABELS: Record<string, string> = {
  ad_platform: "Ad platform",
  analytics: "Analytics",
  call_tracking: "Call tracking",
  other: "Other",
};

export default function PlatformsPage() {
  const [platforms, setPlatforms] = useState<PlatformFull[] | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("other");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const r = await api<{ platforms: PlatformFull[] }>("/api/platforms");
    setPlatforms(r.platforms);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await api("/api/platforms", { method: "POST", body: JSON.stringify({ name: name.trim(), category }) });
      toast.success(`${name.trim()} added`);
      setName("");
      setAddOpen(false);
      load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not add platform.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (p: PlatformFull) => {
    try {
      await api(`/api/platforms/${p.id}`, { method: "DELETE" });
      toast.success(`${p.name} deleted`);
      load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not delete platform.");
    }
  };

  return (
    <div className="max-w-3xl">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="mb-6 flex flex-wrap items-end justify-between gap-4"
      >
        <div>
          <h1 className="font-display text-[34px] font-bold leading-tight tracking-tight">Platforms</h1>
          <p className="mt-1 text-[14px] text-muted">
            The places conversions live — ad platforms, analytics, call tracking. Add custom ones as clients need
            them.
          </p>
        </div>
        <Button variant="primary" onClick={() => setAddOpen(true)}>
          <Plus size={15} />
          Add platform
        </Button>
      </motion.div>

      {platforms === null ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-edge bg-surface/60">
          {platforms.map((p, i) => {
            const color = platformColor(p.slug);
            return (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                className="row-sheen flex items-center gap-4 border-b border-edge px-5 py-3.5 last:border-0"
              >
                <span
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-[13px] font-bold"
                  style={{
                    color,
                    background: "color-mix(in srgb, " + color + " 12%, transparent)",
                    boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${color} 30%, transparent)`,
                  }}
                >
                  {p.name.slice(0, 2)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-display text-[15px] font-semibold tracking-tight">
                    {p.name}
                    {p.isBuiltIn && (
                      <Tooltip content="Built-in platform — always available, cannot be renamed or deleted">
                        <Lock size={11} className="text-faint" />
                      </Tooltip>
                    )}
                  </p>
                  <p className="text-[12.5px] text-muted">{CATEGORY_LABELS[p.category] ?? p.category}</p>
                </div>
                <div className="flex items-center gap-5 text-[12.5px] text-muted">
                  <span>
                    <span className="font-mono text-ink">{p.clientCount}</span> clients
                  </span>
                  <span>
                    <span className="font-mono text-ink">{p.nameCount}</span> names
                  </span>
                </div>
                {!p.isBuiltIn && (
                  <Tooltip
                    content={
                      p.clientCount > 0 || p.nameCount > 0
                        ? "In use — remove it from all clients first"
                        : "Delete this custom platform"
                    }
                  >
                    <span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-faint hover:text-danger"
                        disabled={p.clientCount > 0 || p.nameCount > 0}
                        onClick={() => remove(p)}
                      >
                        <Trash2 size={14} />
                      </Button>
                    </span>
                  </Tooltip>
                )}
              </motion.div>
            );
          })}
        </div>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent title="Add platform" description="A new place where conversion names can live.">
          <form onSubmit={add} className="space-y-4">
            <div>
              <Label htmlFor="pf-name">Name</Label>
              <Input id="pf-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. TikTok Ads" />
            </div>
            <div>
              <Label>Category</Label>
              <Select
                value={category}
                onValueChange={setCategory}
                className="w-full"
                options={[
                  { value: "ad_platform", label: "Ad platform" },
                  { value: "analytics", label: "Analytics" },
                  { value: "call_tracking", label: "Call tracking" },
                  { value: "other", label: "Other" },
                ]}
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="ghost" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={saving}>
                Add platform
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
