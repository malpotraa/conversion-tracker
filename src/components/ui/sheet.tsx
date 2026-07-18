"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Sheet = DialogPrimitive.Root;
export const SheetTrigger = DialogPrimitive.Trigger;
export const SheetClose = DialogPrimitive.Close;

/** Right-side drawer used for editing conversions and browsing history. */
export function SheetContent({
  children,
  className,
  title,
  description,
}: {
  children: React.ReactNode;
  className?: string;
  title: React.ReactNode;
  description?: string;
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="anim-overlay overlay-blur fixed inset-0 z-50" />
      <DialogPrimitive.Content
        className={cn(
          "anim-sheet fixed right-0 top-0 z-50 h-full w-full max-w-xl",
          "border-l border-edge-strong bg-surface shadow-[-24px_0_80px_rgba(0,0,0,0.55)]",
          "flex flex-col",
          className
        )}
      >
        <div className="flex items-start justify-between px-6 pt-5 pb-4 border-b border-edge shrink-0">
          <div className="min-w-0">
            <DialogPrimitive.Title className="font-display text-lg font-semibold tracking-tight truncate">
              {title}
            </DialogPrimitive.Title>
            {description ? (
              <DialogPrimitive.Description className="text-[13px] text-muted mt-0.5">
                {description}
              </DialogPrimitive.Description>
            ) : (
              <DialogPrimitive.Description className="sr-only">Drawer</DialogPrimitive.Description>
            )}
          </div>
          <DialogPrimitive.Close className="rounded-md p-1.5 text-muted hover:text-ink hover:bg-raised transition-colors cursor-pointer shrink-0">
            <X size={16} />
          </DialogPrimitive.Close>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
