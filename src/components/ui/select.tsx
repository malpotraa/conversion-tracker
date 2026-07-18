"use client";

import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export function Select({
  value,
  onValueChange,
  options,
  placeholder,
  className,
  allLabel,
}: {
  value: string;
  onValueChange: (v: string) => void;
  options: Array<{ value: string; label: string }>;
  placeholder?: string;
  className?: string;
  /** When set, renders an "all" option with empty-string semantics using the sentinel "__all__". */
  allLabel?: string;
}) {
  const items = allLabel ? [{ value: "__all__", label: allLabel }, ...options] : options;
  return (
    <SelectPrimitive.Root
      value={value === "" && allLabel ? "__all__" : value}
      onValueChange={(v) => onValueChange(v === "__all__" ? "" : v)}
    >
      <SelectPrimitive.Trigger
        className={cn(
          "inline-flex h-9.5 items-center justify-between gap-2 rounded-lg bg-surface border border-edge",
          "px-3 text-sm text-ink transition-all duration-200 hover:border-edge-strong cursor-pointer",
          "focus:border-accent/60 outline-none data-[placeholder]:text-faint min-w-36",
          className
        )}
      >
        <SelectPrimitive.Value placeholder={placeholder} />
        <SelectPrimitive.Icon>
          <ChevronDown size={14} className="text-muted" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          className="anim-dialog z-50 min-w-[var(--radix-select-trigger-width)] rounded-xl border border-edge-strong bg-raised shadow-[0_16px_48px_rgba(0,0,0,0.5)] p-1.5"
        >
          <SelectPrimitive.Viewport>
            {items.map((o) => (
              <SelectPrimitive.Item
                key={o.value}
                value={o.value}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-sm cursor-pointer outline-none",
                  "text-muted data-[highlighted]:text-ink data-[highlighted]:bg-overlay data-[state=checked]:text-ink transition-colors"
                )}
              >
                <SelectPrimitive.ItemText>{o.label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator>
                  <Check size={14} className="text-accent" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
