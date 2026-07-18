"use client";

import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "outline" | "ghost" | "danger" | "subtle";
type Size = "sm" | "md" | "icon";

const variants: Record<Variant, string> = {
  primary:
    "bg-accent text-[#1a0d08] font-semibold hover:bg-accent-bright shadow-[0_2px_16px_rgba(255,109,77,0.25)] hover:shadow-[0_4px_24px_rgba(255,109,77,0.4)]",
  outline: "border border-edge-strong text-ink hover:bg-raised hover:border-edge-strong",
  ghost: "text-muted hover:text-ink hover:bg-raised",
  danger: "bg-danger-dim text-danger border border-danger/30 hover:bg-danger/25",
  subtle: "bg-raised text-ink hover:bg-overlay border border-edge",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] gap-1.5",
  md: "h-9.5 px-4 text-sm gap-2",
  icon: "h-8 w-8 shrink-0",
};

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }
>(function Button({ className, variant = "subtle", size = "md", ...props }, ref) {
  return (
    <button
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center rounded-lg cursor-pointer select-none",
        "transition-all duration-200 active:scale-[0.97] disabled:opacity-45 disabled:pointer-events-none",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  );
});
