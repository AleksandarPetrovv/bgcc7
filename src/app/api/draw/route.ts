import { drawFeed, onDraw } from "@/db/draw";
import { sse } from "@/lib/sse";
import { onCasting } from "@/lib/casting";

export const dynamic = "force-dynamic";

// public: the draw is shown on stream anyway, and OBS has no login
export const GET = (req: Request) => sse(
  req,
  drawFeed,
  (fn) => {
    const offs = [onDraw(fn), onCasting(fn)];
    return () => offs.forEach((off) => off());
  },
  5000,
);
