"use client";

import * as SwitchPrimitive from "@radix-ui/react-switch";
import { cn } from "@/lib/utils";

export function Switch({
  checked,
  onCheckedChange,
  className,
  id,
  disabled,
}: {
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
  className?: string;
  id?: string;
  disabled?: boolean;
}) {
  return (
    <SwitchPrimitive.Root
      id={id}
      checked={checked}
      disabled={disabled}
      onCheckedChange={onCheckedChange}
      className={cn(
        "relative h-5.5 w-10 shrink-0 rounded-full border border-edge cursor-pointer transition-colors duration-300",
        checked ? "bg-accent border-accent" : "bg-overlay",
        "disabled:opacity-40 disabled:pointer-events-none",
        className
      )}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          "block h-4 w-4 rounded-full bg-ink shadow-md transition-transform duration-300 will-change-transform",
          "data-[state=checked]:translate-x-[19px] data-[state=unchecked]:translate-x-[3px]",
          checked && "bg-[#1a0d08]"
        )}
        style={{ transitionTimingFunction: "cubic-bezier(0.34, 1.56, 0.64, 1)" }}
      />
    </SwitchPrimitive.Root>
  );
}
