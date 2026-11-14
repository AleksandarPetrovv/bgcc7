"use client";

import { motion } from "motion/react";
import { EASE } from "@/lib/ease";
import { Backdrop, Echo, Lockup } from "./chrome";
import { StageFrame } from "./overlay-view";

const rise = (delay: number) => ({ initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.7, delay, ease: EASE } });

export function OfflineScene({ num, host }: { num: string; host: string }) {
  return (
    <StageFrame>
      <div className="absolute inset-0 overflow-hidden text-paper">
        <Backdrop num={num} tint="var(--rose)" />
        <div className="absolute inset-x-0 top-[250px] flex flex-col items-center">
          <motion.div initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, ease: EASE }}>
            <Lockup num={num} size={240} animate />
          </motion.div>
          <motion.div className="mt-32" {...rise(0.5)}>
            <Echo text="Stream Offline" className="text-[96px]" />
          </motion.div>
        </div>
        <motion.div className="absolute inset-x-0 bottom-[84px] flex justify-center" {...rise(0.8)}>
          <span className="font-display text-[34px] font-bold text-rose-hi">{host}</span>
        </motion.div>
      </div>
    </StageFrame>
  );
}
