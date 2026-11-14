import type { FeedCaster } from "./overlay-types";

const LOOP = 36;

// [start, end] seconds into the loop; people start and stop at different times, overlap, sometimes all three, sometimes nobody
const SCRIPT: { who: FeedCaster; talks: [number, number][] }[] = [
  { who: { id: "310482917465038852", name: "Nikolay", avatar: "https://a.ppy.sh/4787150" }, talks: [[2, 12], [22, 34]] },
  { who: { id: "587120349871562310", name: "stefka.osu", avatar: "https://a.ppy.sh/4650315" }, talks: [[6, 10], [14, 19], [28, 33]] },
  { who: { id: "702918364520147968", name: "Gerasim", avatar: "https://a.ppy.sh/2558286" }, talks: [[9, 16], [30, 35]] },
];

/** the demo's commentators talking `seconds` into a looping script, in the order they started */
export function demoCasters(seconds: number): FeedCaster[] {
  const t = seconds % LOOP;
  return SCRIPT.flatMap(({ who, talks }) => {
    const on = talks.find(([from, to]) => t >= from && t < to);
    return on ? [{ from: on[0], who }] : [];
  })
    .sort((a, b) => a.from - b.from)
    .map((c) => c.who);
}
