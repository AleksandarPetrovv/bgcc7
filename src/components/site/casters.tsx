"use client";

import { AnimatePresence, motion } from "motion/react";
import type { FeedCaster } from "@/lib/overlay-types";
import { Pfp } from "@/components/site/pfp";
import { cn } from "@/lib/utils";
import { EASE } from "@/lib/ease";

// the server sends only who is talking right now, in the order they started; three is all the room there is
const MAX = 3;

/** the commentators talking right now: round picture with a green outline and the name, fading in and out as they start and stop. `className` places it */
export function Casters({ casters, small, className }: { casters?: FeedCaster[]; small?: boolean; className?: string }) {
  return (
    <div className={cn("pointer-events-none relative flex flex-col items-end", small ? "gap-1.5" : "gap-2", className)}>
      <AnimatePresence mode="popLayout">
        {casters?.slice(0, MAX).map((c) => (
          <motion.div
            key={c.id}
            layout="position"
            className="flex items-center gap-3"
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 14 }}
            transition={{ duration: 0.4, ease: EASE }}
          >
            <span className={cn("truncate font-display font-black leading-none text-paper [text-shadow:0_1px_8px_var(--ink)]", small ? "max-w-[10rem] text-[15px]" : "max-w-[240px] text-[20px]")}>{c.name}</span>
            <Pfp src={c.avatar} className={cn("shadow-[0_0_0_3px_var(--balkan-hi)]", small ? "size-9" : "size-12")} />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
