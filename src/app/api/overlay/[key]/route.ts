import { eq } from "drizzle-orm";
import { currentEdition, db } from "@/db";
import { canSee } from "@/lib/authz";
import { matches } from "@/db/schema";
import { sse } from "@/lib/sse";
import { onDraft } from "@/db/drafts";
import { onLobby } from "@/lib/bancho";
import { onLive } from "@/lib/live-scores";
import { onCasting } from "@/lib/casting";
import { resolveOverlay, buildFeed } from "@/lib/overlay-feed";
import { alertId, clear, describeMatch, failingFor, raise } from "@/lib/alerts";
import { staffIds } from "@/db/users";

export const dynamic = "force-dynamic";

const FAILING_AFTER = 60_000;

const g = globalThis as unknown as { bgccFeeds?: Map<string, { at: number; feed: ReturnType<typeof buildFeed> }> };
const feeds = (g.bgccFeeds ??= new Map());
async function sharedFeed(matchId: string) {
  const k = `${currentEdition()}:${matchId}:${await canSee("schedule")}`;
  const hit = feeds.get(k);
  if (hit && Date.now() - hit.at < 250) return hit.feed;
  const feed = buildFeed(matchId);
  feeds.set(k, { at: Date.now(), feed });
  feed.catch(() => feeds.delete(k));
  return feed;
}

const g2 = globalThis as unknown as { bgccOverlayKeys?: Map<string, { at: number; res: ReturnType<typeof resolveOverlay> }> };
const resolved = (g2.bgccOverlayKeys ??= new Map());
function sharedResolve(key: string) {
  const k = `${currentEdition()}:${key}`;
  const hit = resolved.get(k);
  if (hit && Date.now() - hit.at < 250) return hit.res;
  const res = resolveOverlay(key);
  resolved.set(k, { at: Date.now(), res });
  res.catch(() => resolved.delete(k));
  return res;
}

export async function GET(req: Request, { params }: { params: Promise<{ key: string }> }) {
  // proxy.ts only lowercases page urls, so the api does it for its own key
  const key = decodeURIComponent((await params).key).toLowerCase();
  if (!(await resolveOverlay(key)).found) return Response.json({ error: "notfound" }, { status: 404 });

  // live packets arrive ~10/s per streamer, only this overlay's own match should wake it
  let shown: string | null = null;
  const subscribe = (fn: () => void) => {
    const offs = [onDraft((id) => (shown === null || id === shown) && fn()), onLobby(() => fn()), onLive((id) => (shown === null || id === shown) && fn()), onCasting(fn)];
    return () => offs.forEach((off) => off());
  };

  const id = alertId("overlayFailing", key);
  return sse(
    req,
    async () => {
      let matchId: string | null = null;
      try {
        matchId = (await sharedResolve(key)).matchId;
        shown = matchId;
        const feed = matchId ? await sharedFeed(matchId) : null;
        clear(id);
        return feed;
      } catch (e) {
        if (failingFor(id, FAILING_AFTER)) await overlayFailing(id, matchId, e).catch((err) => console.error("overlayFailing alert failed", err));
        throw e;
      }
    },
    subscribe,
    1000,
  );
}

async function overlayFailing(id: string, matchId: string | null, e: unknown) {
  const [m] = matchId ? await db.select({ streamer: matches.streamer }).from(matches).where(eq(matches.id, matchId)).limit(1) : [];
  raise(
    { id, kind: "overlayFailing", level: "gold", match: matchId ? await describeMatch(matchId) : undefined, href: "/admin/stream", detail: e instanceof Error ? e.message : String(e) },
    { hosts: true, osuIds: await staffIds(m?.streamer).catch(() => []) },
  );
}
