"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useMounted } from "./use-mounted";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";
import { EASE } from "@/lib/ease";

/** viewport coords; `up` = opens above, `top` is then the edge it hangs from */
export type PopPlace = { left: number; top: number; width: number; up?: boolean };
const EDGE = 8;

function useAnchoredPopup(anchor: React.RefObject<HTMLElement | null>, open: boolean, onClose: () => void, place: (r: DOMRect) => PopPlace, box: React.RefObject<HTMLElement | null>) {
  const mounted = useMounted();
  const [pos, setPos] = useState<PopPlace | null>(null);
  const cb = useRef({ onClose, place });
  useEffect(() => {
    cb.current = { onClose, place };
  });

  useLayoutEffect(() => {
    if (!open) return;
    const at = () => {
      const r = anchor.current?.getBoundingClientRect();
      if (!r) return;
      const p = cb.current.place(r);
      const width = Math.min(p.width, window.innerWidth - 2 * EDGE);
      setPos({ ...p, width, left: Math.max(EDGE, Math.min(p.left, window.innerWidth - EDGE - width)) });
    };
    at();
    window.addEventListener("resize", at);
    window.addEventListener("scroll", at, true);
    return () => {
      window.removeEventListener("resize", at);
      window.removeEventListener("scroll", at, true);
    };
  }, [open, anchor]);

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      const el = e.target as Node;
      if (!box.current?.contains(el) && !anchor.current?.contains(el)) cb.current.onClose();
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && cb.current.onClose();
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open, anchor, box]);

  return { mounted, pos };
}

type Props = Omit<React.HTMLAttributes<HTMLDivElement>, "style" | keyof React.DOMAttributes<HTMLDivElement>> & {
  anchor: React.RefObject<HTMLElement | null>;
  open: boolean;
  onClose: () => void;
  place: (r: DOMRect) => PopPlace;
  /** off = bring your own border/fill/z-index */
  chrome?: boolean;
  ref?: React.RefObject<HTMLDivElement | null>;
  onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>;
  onPointerEnter?: React.PointerEventHandler<HTMLDivElement>;
  onPointerLeave?: React.PointerEventHandler<HTMLDivElement>;
  children: React.ReactNode;
};

export function AnchoredPopup({ anchor, open, onClose, place, chrome = true, ref, className, children, ...rest }: Props) {
  const own = useRef<HTMLDivElement>(null);
  const box = ref ?? own;
  const { mounted, pos } = useAnchoredPopup(anchor, open, onClose, place, box);
  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open && pos && (
        <motion.div
          ref={box}
          // a clip wipe instead of scaleY: scaling the box would squash its text
          initial={{ opacity: 0, clipPath: pos.up ? "inset(40% -12px -12px -12px)" : "inset(-12px -12px 40% -12px)", y: pos.up ? 8 : -8 }}
          animate={{ opacity: 1, clipPath: "inset(-12px -12px -12px -12px)", y: 0 }}
          exit={{ opacity: 0, clipPath: pos.up ? "inset(30% -12px -12px -12px)" : "inset(-12px -12px 30% -12px)", y: pos.up ? 6 : -6, transition: { duration: 0.15 } }}
          transition={{ duration: 0.28, ease: EASE }}
          className={cn("fixed", chrome && "z-[70] overflow-hidden border border-rose bg-coal shadow-[6px_6px_0_0_var(--rose-deep)]", className)}
          style={{
            left: pos.left,
            width: pos.width,
            ...(pos.up ? { bottom: window.innerHeight - pos.top } : { top: pos.top }),
          }}
          {...rest}
        >
          {chrome && <span className="pointer-events-none absolute inset-x-0 top-0 z-10 h-0.5 bg-gradient-to-r from-rose via-rose-hi to-transparent" aria-hidden />}
          {children}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
