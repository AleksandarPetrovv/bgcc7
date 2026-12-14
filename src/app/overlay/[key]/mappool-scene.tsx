"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, Pause } from "lucide-react";
import { useNow } from "@/components/site/flip-countdown";
import { Notes } from "@/components/site/title-marks";
import { slotColor } from "@/lib/format-plan";
import { modHi } from "@/lib/theme";
import type { FeedMap, OverlayFeed } from "@/lib/overlay-types";
import { cn } from "@/lib/utils";
import { Backdrop, editionNum, HeaderSide, LABEL, Lockup, Rule, Slant, TEAM } from "./chrome";
import { MOD_ORDER, MODS } from "@/lib/mods";
import { EASE } from "@/lib/ease";
import { StreamChat } from "./stream-chat";

const GROUPS = MOD_ORDER;
const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, "");

function groupFor(map: FeedMap) {
  const mod = norm(map.mod);
  const hit = GROUPS.find((k) => [k, MODS[k].short, MODS[k].label].some((v) => norm(v) === mod));
  if (hit) return hit;
  const prefix = map.slot.trim().match(/^[a-z]+/i)?.[0].toLowerCase();
  return GROUPS.find((k) => MODS[k].short.toLowerCase() === prefix);
}

const SWAP = { initial: { opacity: 0, y: 14, filter: "blur(4px)" }, animate: { opacity: 1, y: 0, filter: "blur(0px)" }, exit: { opacity: 0, y: -14, filter: "blur(4px)" }, transition: { duration: 0.4, ease: EASE } } as const;

/** the draft clock under the turn: the pick/ban countdown, the wait before it starts, or a team timeout's time left */
function Clock({ feed }: { feed: OverlayFeed }) {
  const c = feed.clock ?? null;
  const until = c && "until" in c ? c.until : null;
  const now = useNow(until != null);
  const left = until == null ? 0 : Math.max(0, Math.ceil((until - Math.max(feed.at, now ?? feed.at)) / 1000));
  const time = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  const key = !c ? "none" : c.kind === "timeout" ? `timeout${c.team}` : `${c.kind}${"until" in c ? c.until : ""}`;
  return (
    <div className="absolute inset-x-0 top-full mt-4 flex justify-center">
      <AnimatePresence mode="popLayout" initial={false}>
        {c && c.kind !== "paused" && (
          <motion.div key={key} {...SWAP} className="font-display font-bold leading-none">
            <span className={cn("num text-[30px] font-black transition-colors duration-300", c.kind === "turn" && left <= 10 ? "text-gold-hi" : "text-paper")}>{time}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Turn({ feed }: { feed: OverlayFeed }) {
  const t = feed.turn;
  const c = feed.clock;
  const gap = c?.kind === "gap";
  // a team timeout or the ref's pause takes the turn's place
  const key =
    c?.kind === "paused" ? "paused" : c?.kind === "timeout" ? `timeout${c.team}` : t ? (t.kind === "tb" ? "tb" : `${t.kind}${t.team}${feed.steps.length}${gap ? "gap" : ""}`) : feed.current ? `now${feed.current.slot}` : "none";
  return (
    <div className="relative flex h-full items-center justify-center">
      <Clock feed={feed} />
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div key={key} {...SWAP} className="flex flex-col items-center gap-1.5">
          {c?.kind === "paused" ? (
            <span className="flex items-center gap-4 text-gold-hi">
              <Pause className="size-[44px] fill-current" strokeWidth={0} />
              <span className="heading-slam text-[56px] leading-none">Paused</span>
            </span>
          ) : c?.kind === "timeout" ? (
            <>
              <span className="heading-slam text-[56px] leading-none" style={{ color: TEAM[c.team - 1].hi }}>
                {c.team === 1 ? "Red" : "Blue"}
              </span>
              <span className="relative px-1 text-[20px] font-display font-bold text-paper">
                timeout
                <motion.span className="absolute inset-x-0 -bottom-1.5 h-[3px] origin-center" style={{ background: TEAM[c.team - 1].c }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.5, delay: 0.15, ease: EASE }} />
              </span>
            </>
          ) : t && t.kind !== "tb" ? (
            <>
              <span className="relative" style={{ color: TEAM[t.team - 1].hi }}>
                <span className="heading-slam text-[56px] leading-none">{t.team === 1 ? "Red" : "Blue"}</span>
                <motion.span animate={{ x: t.team === 1 ? [0, -7, 0] : [0, 7, 0] }} transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }} className={cn("absolute top-1/2 flex -translate-y-1/2", t.team === 1 ? "right-full mr-3" : "left-full ml-3")}>
                  {t.team === 1 ? <ArrowLeft className="size-9" strokeWidth={3} /> : <ArrowRight className="size-9" strokeWidth={3} />}
                </motion.span>
              </span>
              <span className="relative px-1 text-[20px] font-display font-bold text-paper">
                {t.kind === "pick" ? "picks" : "bans"}
                {gap && " next in"}
                <motion.span className="absolute inset-x-0 -bottom-1.5 h-[3px] origin-center" style={{ background: TEAM[t.team - 1].c }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.5, delay: 0.15, ease: EASE }} />
              </span>
            </>
          ) : t?.kind === "tb" ? (
            <span className="heading-slam text-[48px] leading-none text-gold-hi">Tiebreaker</span>
          ) : feed.current ? (
            // laid out like "Red picks": the slot in its colour, "Up Next" underlined in the slot colour
            <>
              <span className="heading-slam text-[56px] leading-none" style={{ color: modHi(slotColor(feed.current.slot.toUpperCase())) }}>{feed.current.slot}</span>
              <span className="relative px-1 text-[20px] font-display font-bold text-paper">
                Up Next
                <motion.span className="absolute inset-x-0 -bottom-1.5 h-[3px] origin-center" style={{ background: slotColor(feed.current.slot.toUpperCase()) }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.5, delay: 0.15, ease: EASE }} />
              </span>
            </>
          ) : null}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export function MappoolScene({ feed }: { feed: OverlayFeed }) {
  const bySlot = new Map(feed.pool.map((m) => [norm(m.slot), m]));
  const groups: { key: string; short: string; label: string; color: string; maps: FeedMap[] }[] = feed.groups?.length
    ? feed.groups.map((g) => ({ key: g.name, short: g.name, label: "", color: g.color, maps: g.slots.flatMap((x) => bySlot.get(norm(x)) ?? []) })).filter((g) => g.maps.length)
    : GROUPS.map((key) => ({ key, ...MODS[key], maps: feed.pool.filter((m) => groupFor(m) === key) })).filter((g) => g.maps.length);
  const steps = new Map(feed.steps.map((s) => [norm(s.slot), s]));
  let rows = 4;
  while (rows < 12 && groups.reduce((n, g) => n + Math.ceil(g.maps.length / rows), 0) > 6) rows++;
  rows = Math.min(rows, Math.max(1, ...groups.map((g) => g.maps.length)));
  const spans = groups.map((g) => Math.max(1, Math.ceil(g.maps.length / rows)));
  const cardH = Math.min(122, Math.floor((640 - (rows - 1) * 12) / rows));
  const big = cardH >= 96;
  const modColor = (slot: string) => Object.values(MODS).find((m) => slot.toUpperCase().replace(/\d+$/, "") === m.short)?.color;
  const nowSlot = feed.current ? norm(feed.current.slot) : null;
  const skill = !!feed.groups?.length;

  return (
    <div className="absolute inset-0 overflow-hidden text-paper">
      <Backdrop num={editionNum(feed)} tint="var(--rose)" />

      <header className="absolute inset-x-[72px] top-[36px] grid h-[120px] grid-cols-[minmax(0,1fr)_360px_minmax(0,1fr)] items-center gap-6">
        <HeaderSide team={feed.teams[0]} side={0} score={feed.match.score[0]} firstTo={feed.match.firstTo} />
        <Turn feed={feed} />
        <HeaderSide team={feed.teams[1]} side={1} score={feed.match.score[1]} firstTo={feed.match.firstTo} />
      </header>

      <div className="absolute inset-x-[72px] top-[205px] flex items-end justify-between pb-4">
        <Rule className="absolute inset-x-0 bottom-0" />
        <div className="flex items-center gap-5">
          <span className="flex text-[72px] leading-none"><Notes /></span>
          <h1 className="font-display text-[48px] font-black italic uppercase leading-none">Mappool</h1>
        </div>
        <Lockup num={editionNum(feed)} size={30} />
      </div>

      <div className="absolute inset-x-[72px] top-[300px] grid gap-5" style={{ gridTemplateColumns: `repeat(${Math.max(1, spans.reduce((a, b) => a + b, 0))}, minmax(0, 1fr))` }}>
        {groups.map((g, gi) => (
          <section key={g.key} className="flex min-w-0 flex-col gap-3" style={{ gridColumn: `span ${spans[gi]}` }}>
            <h2 className="flex items-baseline gap-3 border-b-[3px] pb-1.5" style={{ borderColor: g.color }}>
              <span className="text-[20px] font-display font-black" style={{ color: modHi(g.color) }}>{g.short}</span>
              {g.label && <span className={LABEL}>{g.label}</span>}
            </h2>
            <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${spans[gi]}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, ${cardH}px)`, gridAutoFlow: "column" }}>
            {g.maps.map((map, mi) => {
              const step = steps.get(norm(map.slot));
              const ban = step?.kind === "ban";
              const pick = step?.kind === "pick";
              const now = !ban && nowSlot === norm(map.slot);
              const done = ban || (pick && !now);
              const mk = groupFor(map);
              const team = step ? TEAM[step.team - 1] : null;
              const won = pick && step.winner ? step.winner : null;
              const stamp = step && team && !now ? { word: ban ? "Banned" : won ? "Won" : "Picked", side: won ? TEAM[won - 1] : team, name: feed.teams[(won ?? step.team) - 1].name } : null;
              return (
                <motion.article
                  key={`${map.slot}-${map.id}`}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: gi * 0.06 + mi * 0.04, ease: EASE }}
                  className="relative overflow-hidden border-2 bg-coal transition-[border-color,box-shadow] duration-500"
                  style={{
                    height: cardH,
                    borderColor: now ? "var(--gold)" : "var(--line)",
                    boxShadow: now ? "0 0 0 3px color-mix(in srgb, var(--gold) 35%, transparent), 6px 6px 0 0 var(--gold-deep)" : "4px 4px 0 0 color-mix(in srgb, var(--rose-deep) 42%, transparent)",
                  }}
                >
                  <div className={cn("absolute inset-0 transition-[filter,opacity] duration-500", done && "opacity-15 grayscale")} aria-hidden>
                    {map.cover && <div className="absolute -inset-3 bg-cover bg-center opacity-45 blur-[3px]" style={{ backgroundImage: `url(${JSON.stringify(map.cover)})` }} />}
                    <div className="absolute inset-0 bg-[linear-gradient(90deg,color-mix(in_srgb,var(--ink)_95%,transparent)_30%,color-mix(in_srgb,var(--ink)_55%,transparent))]" />
                  </div>
                  {!now && <span className={cn("absolute inset-y-0 left-0 w-[6px]", done && "opacity-25 grayscale")} style={{ background: g.color }} aria-hidden />}
                  {pick && team && !now && (
                    <motion.svg
                      className="pointer-events-none absolute inset-0 z-10 size-full"
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      style={{ filter: `drop-shadow(3px 3px 0 ${team.deep})` }}
                      initial={{ clipPath: "inset(0 100% 0 0)" }}
                      animate={{ clipPath: "inset(0 0% 0 0)" }}
                      transition={{ duration: 0.45, ease: EASE }}
                      aria-hidden
                    >
                      <line x1="2" y1="88" x2="98" y2="12" stroke={team.c} strokeWidth="8" vectorEffect="non-scaling-stroke" />
                    </motion.svg>
                  )}
                  {stamp && (
                    <motion.div
                      key={stamp.word}
                      className="absolute inset-0 z-20 flex items-center justify-center"
                      initial={{ scale: 2.2, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: "spring", stiffness: 420, damping: 18 }}
                    >
                      <span className="flex flex-col items-center border-[3px] bg-ink/85 px-4 py-1" style={{ borderColor: stamp.side.c, boxShadow: `4px 4px 0 0 ${stamp.side.deep}` }}>
                        <span className="font-display text-[26px] font-black italic uppercase leading-none" style={{ color: stamp.side.hi }}>
                          {stamp.word}
                        </span>
                        <span className={cn("max-w-[200px] truncate font-display font-bold text-paper", big ? "text-[20px]" : "text-[13px]")}>{stamp.name}</span>
                      </span>
                    </motion.div>
                  )}
                  {pick && team && !now && (
                    <motion.span
                      key={`flash-${map.slot}`}
                      className="pointer-events-none absolute inset-0"
                      style={{ background: team.c }}
                      initial={{ opacity: 0.55 }}
                      animate={{ opacity: 0 }}
                      transition={{ duration: 0.9, ease: "easeOut" }}
                      aria-hidden
                    />
                  )}
                  <div className={cn("relative flex h-full flex-col justify-center gap-1 pl-5 pr-3 transition-opacity duration-500", done && "opacity-25 grayscale")}>
                    <div className="flex items-center gap-2">
                      <span className="-ml-[3px] font-display text-[30px] font-black italic leading-none" style={{ color: modHi(modColor(map.slot) ?? g.color) }}>
                        {map.slot}
                      </span>
                      {skill && mk && mk !== "Tiebreaker" && (
                        <Slant className={cn("absolute right-2.5 top-2 px-1.5 font-display font-black", big ? "text-[18px] leading-6" : "text-[13px] leading-5")} layer="border" style={{ borderColor: modHi(MODS[mk].color) }}>
                          <span style={{ color: modHi(MODS[mk].color) }}>{MODS[mk].short}</span>
                        </Slant>
                      )}
                    </div>
                    <h3 className={cn("truncate font-black leading-tight", big ? "text-[21px]" : "text-[19px]")}>{map.title}</h3>
                    <div className={cn("flex items-baseline gap-3 font-bold", big ? "text-[18px]" : "text-[14px]")}>
                      {big && <p className="min-w-0 truncate text-paper/90">[{map.version}]</p>}
                      <span className="num ml-auto shrink-0 font-black text-gold-hi">{map.sr.toFixed(2)}★</span>
                    </div>
                  </div>
                </motion.article>
              );
            })}
            </div>
          </section>
        ))}
      </div>
      {!!feed.chat?.length && (
        // under the tiebreaker column (always last and a single map), bottom-anchored
        <div className="absolute bottom-[40px] right-[72px] flex">
          <StreamChat lines={feed.chat} rows={6} className="w-[340px]" delay={0.8} />
        </div>
      )}
    </div>
  );
}
