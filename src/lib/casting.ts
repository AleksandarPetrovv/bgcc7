import "server-only";
import { EventEmitter } from "node:events";
import { currentEdition, siteEdition } from "@/db";
import { discordByName } from "@/db/users";
import { globalStore } from "./global-store";
import { getLive } from "./twitch";
import { staffNames } from "./staff-names";
import type { FeedCaster } from "./overlay-types";

// who is in and who is talking in casting call 1 and 2; lib/discord-gateway.ts writes it, the stream feeds read it
type Call = { present: Map<string, FeedCaster>; speaking: Map<string, number> };
const calls = globalStore("bgccCasting", () => [0, 1].map((): Call => ({ present: new Map(), speaking: new Map() })));
const bus = globalStore("bgccCastingBus", () => new EventEmitter().setMaxListeners(0));
const changed = () => bus.emit("change");

export function onCasting(fn: () => void) {
  bus.on("change", fn);
  return () => void bus.off("change", fn);
}

export function setPresent(slot: number, people: FeedCaster[]) {
  calls[slot].present = new Map(people.map((p) => [p.id, p]));
  changed();
}

// discord ends "speaking" on every short pause, so someone counts as talking until this long after their last word
const HOLD_MS = 1200;
const holds = globalStore("bgccCastingHolds", () => new Map<string, ReturnType<typeof setTimeout>>());

export function setSpeaking(slot: number, id: string, on: boolean) {
  const s = calls[slot].speaking;
  const key = `${slot}:${id}`;
  clearTimeout(holds.get(key));
  holds.delete(key);
  if (on) {
    if (s.has(id)) return;
    s.set(id, Date.now());
    return changed();
  }
  if (!s.has(id)) return;
  holds.set(
    key,
    setTimeout(() => {
      holds.delete(key);
      if (s.delete(id)) changed();
    }, HOLD_MS),
  );
}

/** no bot listens in this call any more, so nobody there can be heard talking */
export function quietCall(slot: number) {
  calls[slot].speaking.clear();
  changed();
}

const MAX = 3;
const talking = (c: Call) =>
  [...c.speaking]
    .filter(([id]) => c.present.has(id))
    .sort((a, b) => a[1] - b[1])
    .slice(0, MAX)
    .map(([id]) => c.present.get(id)!);

// shortcut: one twitch channel for the whole site, parallel streams need each stream's own channel here later
const air = globalStore("bgccCastingAir", () => ({ on: false, at: 0 }));
const onAir = () => {
  if (Date.now() - air.at > 10_000) {
    air.at = Date.now();
    void getLive().then((v) => (air.on = !!v));
  }
  return air.on;
};

const names = globalStore("bgccCastingNames", () => new Map<string, { at: number; ids: Promise<Map<string, string>> }>());
const linked = (field: string) => {
  const hit = names.get(field);
  if (hit && Date.now() - hit.at < 30_000) return hit.ids;
  const ids = discordByName(staffNames(field));
  names.set(field, { at: Date.now(), ids });
  ids.catch(() => names.delete(field));
  return ids;
};

/** the people talking in the match's casting call: the call (1 or 2) holding most of its commentators */
export async function castersForMatch(commentators: string | null): Promise<FeedCaster[]> {
  if (!commentators || calls.every((c) => !c.present.size) || currentEdition() !== siteEdition() || !onAir()) return [];
  const ids = [...(await linked(commentators)).values()];
  const here = calls.map((c) => ids.filter((id) => c.present.has(id)).length);
  const best = Math.max(...here);
  return best ? talking(calls[here.indexOf(best)]) : [];
}

export const castersForDraw = (): FeedCaster[] => (calls[0].present.size && onAir() ? talking(calls[0]) : []);
