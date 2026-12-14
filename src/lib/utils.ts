export { cn } from "cn"

export const cssVars = (o: Record<string, string | number>) => o as React.CSSProperties;

/** keyboard focus ring for a focusable horizontal scroll region (role="region" tabIndex={0}); inset so overflow clipping can't cut it */
export const SCROLL_FOCUS = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-rose";

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export const scrollBehavior = (): ScrollBehavior => (reducedMotion() ? "instant" : "smooth");

export const within = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);
