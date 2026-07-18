"use client";

import { cn } from "@/lib/utils";
import { platformColor } from "@/lib/platform-meta";

/** Colored platform chip: brand-hued dot + name on a translucent pill. */
export function PlatformChip({
  slug,
  name,
  size = "md",
  onRemove,
  className,
}: {
  slug: string;
  name: string;
  size?: "sm" | "md";
  onRemove?: () => void;
  className?: string;
}) {
  const color = platformColor(slug);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap",
        "transition-all duration-200",
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-[12.5px]",
        className
      )}
      style={{
        color,
        borderColor: "color-mix(in srgb, " + color + " 35%, transparent)",
        background: "color-mix(in srgb, " + color + " 10%, transparent)",
      }}
    >
      <span
        className={cn("rounded-full shrink-0", size === "sm" ? "h-1.5 w-1.5" : "h-2 w-2")}
        style={{ background: color, boxShadow: `0 0 8px ${color}` }}
      />
      {name}
      {onRemove && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="ml-0.5 -mr-1 rounded-full p-0.5 opacity-60 hover:opacity-100 hover:bg-white/10 transition-all cursor-pointer"
          aria-label={`Remove ${name}`}
        >
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
            <path d="M1 1L9 9M9 1L1 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      )}
    </span>
  );
}

export function Badge({
  children,
  tone = "neutral",
  className,
  title,
}: {
  children: React.ReactNode;
  tone?: "neutral" | "accent" | "success" | "warning" | "danger";
  className?: string;
  title?: string;
}) {
  const tones = {
    neutral: "bg-raised text-muted border-edge",
    accent: "bg-accent-dim text-accent border-accent/30",
    success: "bg-success-dim text-success border-success/30",
    warning: "bg-warning-dim text-warning border-warning/30",
    danger: "bg-danger-dim text-danger border-danger/30",
  };
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { tone: "success" | "neutral" | "warning" | "danger"; label: string }> = {
    active: { tone: "success", label: "active" },
    planned: { tone: "neutral", label: "planned" },
    paused: { tone: "warning", label: "paused" },
    archived: { tone: "danger", label: "archived" },
  };
  const s = map[status] ?? { tone: "neutral" as const, label: status };
  return <Badge tone={s.tone}>{s.label}</Badge>;
}
