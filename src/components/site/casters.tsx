"use client";

import { AnimatePresence, motion } from "motion/react";
import type { FeedCaster } from "@/lib/overlay-types";
import { Pfp } from "@/components/site/pfp";
import { cn } from "@/lib/utils";
import { EASE } from "@/lib/ease";

// the server sends only who is talking right now, in the order they started; three is all the room there is
const MAX = 3;

/** the commentators talking right now: round picture with a green outline and the name, fading in and out as they start and stop. `className` places it.
 * `pairs`: two to a row with an odd last one centred under them, and no cap */
export function Casters({ casters, small, pairs, className }: { casters?: FeedCaster[]; small?: boolean; pairs?: boolean; className?: string }) {
  const list = (pairs ? casters : casters?.slice(0, MAX)) ?? [];
  return (
    <div className={cn("pointer-events-none relative", pairs ? "grid w-max max-w-full grid-cols-[repeat(2,minmax(0,max-content))] justify-items-center gap-x-6" : "flex flex-col items-end", small ? "gap-y-1.5" : "gap-y-2", className)}>
      <AnimatePresence mode="popLayout">
        {list.map((c, i) => (
          <motion.div
            key={c.id}
            layout="position"
            className={cn("flex min-w-0 max-w-full items-center gap-3", pairs && i === list.length - 1 && list.length % 2 && "col-span-2")}
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 14 }}
            transition={{ duration: 0.4, ease: EASE }}
          >
            <span className={cn("min-w-0 truncate font-display font-black leading-none text-paper [text-shadow:0_1px_8px_var(--ink)]", small ? "max-w-[10rem] text-[15px]" : "max-w-[240px] text-[20px]")}>{c.name}</span>
            <Pfp src={c.avatar} className={cn("shadow-[0_0_0_3px_var(--balkan-hi)]", small ? "size-9" : "size-12")} />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
