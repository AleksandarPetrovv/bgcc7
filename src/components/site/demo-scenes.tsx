"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronRight, Film } from "lucide-react";
import { EASE } from "@/lib/ease";
import { cn } from "@/lib/utils";
import { SlantBg } from "./slant";
import { Tabs } from "./tabs";

const SWAP = { initial: { opacity: 0, x: 16 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: 16 }, transition: { duration: 0.35, ease: EASE } } as const;
const PANEL = "border border-line bg-ink/90 shadow-lg backdrop-blur-sm";

const IDLE_MS = 2500;

/** the demos' scene picker, top right (`bottom`: bottom right): the tab shows what's playing, picking one plays it from its start; folds away to a small button. `idle`: fades out while the mouse rests */
export function DemoScenes({ options, index, onPick, bottom, idle }: { options: string[]; index: number; onPick: (i: number) => void; bottom?: boolean; idle?: boolean }) {
  const [open, setOpen] = useState(true);
  const [awake, setAwake] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!idle) return;
    let timer = 0;
    const sleep = () => (box.current?.matches(":hover, :has(:focus-visible)") ? (timer = window.setTimeout(sleep, IDLE_MS)) : setAwake(false));
    const wake = () => {
      setAwake(true);
      clearTimeout(timer);
      timer = window.setTimeout(sleep, IDLE_MS);
    };
    wake();
    window.addEventListener("pointermove", wake);
    window.addEventListener("keydown", wake);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointermove", wake);
      window.removeEventListener("keydown", wake);
    };
  }, [idle]);
  return (
    <motion.div
      ref={box}
      animate={{ opacity: awake ? 1 : 0 }}
      transition={{ duration: awake ? 0.25 : 0.6, ease: EASE }}
      className={cn("fixed right-4 z-[90] flex justify-end text-paper", bottom ? "bottom-4" : "top-4", !awake && "pointer-events-none")}
    >
      <AnimatePresence mode="popLayout">
        {open ? (
          <motion.div key="scenes" {...SWAP} className="relative isolate flex min-w-0 items-center gap-3 py-1.5 pl-2 pr-5">
            <SlantBg className={PANEL} />
            <button type="button" onClick={() => setOpen(false)} aria-label="Hide Scenes" className="grid size-8 shrink-0 place-items-center text-ash transition-colors hover:text-paper">
              <ChevronRight className="size-5" />
            </button>
            <Tabs options={options} index={index} onChange={onPick} label="Demo Scenes" spark className="relative flex-nowrap pt-1" />
          </motion.div>
        ) : (
          <motion.button key="tab" type="button" {...SWAP} onClick={() => setOpen(true)} aria-label="Show Scenes" className="relative isolate grid h-12 w-14 place-items-center text-ash transition-colors hover:text-paper">
            <SlantBg className={PANEL} />
            <Film className="size-5" />
          </motion.button>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
