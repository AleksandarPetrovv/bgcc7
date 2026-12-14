import type { Viewport } from "next";

/** stream pages (overlay, draw, their demos) are desktop OBS scenes: a phone shows the desktop layout shrunk to fit, never a phone layout.
 * 1440 because phone browsers won't zoom out past 25% (4 x a 360px phone); no initial-scale (next adds 1), else phones open zoomed in */
export const streamViewport: Viewport = { width: 1440, initialScale: undefined };
