"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export function DialogContent({
  children,
  className,
  title,
  description,
  wide,
}: {
  children: React.ReactNode;
  className?: string;
  title: string;
  description?: string;
  wide?: boolean;
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="anim-overlay overlay-blur fixed inset-0 z-50" />
      <DialogPrimitive.Content
        className={cn(
          "anim-dialog fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2",
          "w-[calc(100vw-2rem)] rounded-2xl border border-edge-strong bg-surface shadow-[0_24px_80px_rgba(0,0,0,0.6)]",
          wide ? "max-w-2xl" : "max-w-md",
          className
        )}
      >
        <div className="flex items-start justify-between px-6 pt-5 pb-1">
          <div>
            <DialogPrimitive.Title className="font-display text-lg font-semibold tracking-tight">
              {title}
            </DialogPrimitive.Title>
            {description ? (
              <DialogPrimitive.Description className="text-[13px] text-muted mt-0.5">
                {description}
              </DialogPrimitive.Description>
            ) : (
              <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
            )}
          </div>
          <DialogPrimitive.Close className="rounded-md p-1.5 text-muted hover:text-ink hover:bg-raised transition-colors cursor-pointer">
            <X size={16} />
          </DialogPrimitive.Close>
        </div>
        <div className="px-6 pb-6 pt-3">{children}</div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
