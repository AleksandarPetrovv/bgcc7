import { cn } from "@/lib/utils";

/** the pink "something needs you here" dot on a nav item */
export function Dot({ className }: { className?: string }) {
  return <span className={cn("size-2 shrink-0 rounded-full bg-rose shadow-[0_0_0_2px_var(--ink)]", className)} aria-hidden />;
}
