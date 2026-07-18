"use client";

import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const base =
  "w-full rounded-lg bg-surface border border-edge px-3 text-sm text-ink placeholder:text-faint " +
  "transition-all duration-200 hover:border-edge-strong focus:border-accent/60 focus:bg-raised " +
  "focus:shadow-[0_0_0_3px_rgba(255,109,77,0.12)] outline-none";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return <input ref={ref} className={cn(base, "h-9.5", className)} {...props} />;
  }
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...props }, ref) {
    return <textarea ref={ref} className={cn(base, "py-2.5 min-h-20 resize-y", className)} {...props} />;
  }
);

export function Label({ children, className, htmlFor }: { children: React.ReactNode; className?: string; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className={cn("block text-[11px] font-semibold uppercase tracking-[0.12em] text-muted mb-1.5", className)}>
      {children}
    </label>
  );
}
