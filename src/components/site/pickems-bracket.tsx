"use client";

import { Check, Crown, X } from "lucide-react";
import { pickLayout } from "./bracket-layout";
import { useDict } from "./lang";
import { Pic } from "./pfp";
import { PlayerRow } from "./player-row";
import { resolve, seedingOf, type Picks } from "@/lib/pickems";
import { GF, GF_RESET, isGfId } from "@/lib/format";
import { useTournament } from "./tournament";
import { roundName } from "@/lib/i18n/dict";

export type { Picks };
import { cn, SCROLL_FOCUS } from "@/lib/utils";
import { fitBox, useFit } from "./use-fit";
import { HEX } from "@/lib/theme";
import { availOr, colWidth, isPhone, upscale, wirePath } from "@/lib/bracket-geometry";

export function PickemsBracket({ picks, onPick, locked = [] }: { picks: Picks; onPick?: (match: string, team: string) => void; locked?: string[] }) {
  const readOnly = !onPick;
  const t = useDict();
  const { teamById, matches, format: f } = useTournament();
  const { ref, avail } = useFit();
  const seen = availOr(avail);
  const fill = isPhone(avail) ? undefined : colWidth(f, seen);
  const { W, G, H, x, LB, POS, WIN, HEADERS, gfCol, width, height } = pickLayout(f, fill);
  const scale = upscale(seen, width);
  const fit = fitBox(width, height, scale);
  const { slots, picks: clean, resetLive, champion } = resolve(f, picks, seedingOf(f, matches));
  const champ = champion ? teamById(champion) : undefined;
  const real = (id: string) => {
    const m = matches.find((x) => x.id === id);
    return m?.winner ? (m.winner === 1 ? m.team1.id : m.team2.id) || null : null;
  };
  const wireColor = (id: string) => {
    if (!clean[id]) return { stroke: HEX.line, opacity: 1 };
    const w = real(id);
    return w == null ? { stroke: HEX.paper, opacity: 0.3 } : w === clean[id] ? { stroke: "var(--balkan-deep)", opacity: 1 } : { stroke: HEX.rose, opacity: 0.8 };
  };
  const wire = (a: string, b: string) => {
    const [ca, ya] = POS[a];
    const [cb, yb] = POS[b];
    return wirePath(x(ca) + W, ya + H / 2, x(cb), yb + H / 2, G);
  };

  return (
    <div ref={ref} tabIndex={0} role="region" aria-label={t.common.bracket} className={cn("overflow-x-auto overflow-y-hidden pb-4", SCROLL_FOCUS)}>
      <div className="mx-auto mt-10" style={fit.outer}>
      <div className={cn("relative [--spacing:4px] [--text-xs:12px] [--text-sm:14px] [--text-lg:18px] [--text-2xl:24px]", scale === 1 && "mx-auto")} style={fit.inner}>
        <svg className="pointer-events-none absolute inset-0" width={width} height={height} aria-hidden>
          {Object.entries(WIN).map(([a, b]) => (
            <path key={a} d={wire(a, b)} pathLength={1} className="in-draw" style={{ "--d": `${0.55 + POS[a][0] * 0.14}s` } as React.CSSProperties} fill="none" stroke={wireColor(a).stroke} strokeOpacity={wireColor(a).opacity} strokeWidth={2} />
          ))}
          {resetLive && <path d={`M${x(gfCol) + W / 2} ${POS[GF][1] + H} V${POS[GF_RESET][1]}`} style={{ stroke: "var(--gold)" }} strokeWidth={2} strokeDasharray="3 3" />}
        </svg>

        {HEADERS.map((h) => (
          <div
            key={h.t}
            className={cn("in-drop absolute truncate whitespace-nowrap text-center text-xs font-display font-bold", h.gold ? "text-gold-hi" : "text-ash")}
            style={{ left: x(h.c), top: h.y, width: W, "--i": h.c, "--s": "0.12s", "--d": h.y >= LB - 100 ? "0.45s" : "0.15s" } as React.CSSProperties}
          >
            {roundName(t, h.t)}
          </div>
        ))}
        <div className="in-wipe heading-slam absolute text-2xl text-gold-hi" style={{ left: x(0), top: LB - 90, "--d": "0.4s" } as React.CSSProperties}>
          <span className="text-rose-hi">{t.schedule.lower}</span>
        </div>

        {champ && (
          <div key={champ.id} className="in-up absolute border border-gold/40 bg-coal [--d:1.3s]" style={{ left: x(gfCol), top: POS[GF_RESET][1] + H + 30, width: W }}>
            <div className="flex items-center gap-1.5 bg-gold px-2.5 py-1 text-[11.2px] font-display font-bold text-on-fill">
              <Crown className="size-3.5" /> {t.pickems.champion}
            </div>
            <div className="flex items-center gap-3 p-2.5">
              <Pic src={champ.image} className="size-16 shrink-0 rounded-full object-cover" />
              <div className="min-w-0 flex-1 break-words text-center text-lg font-display font-black leading-tight">
                {champ.name}
              </div>
            </div>
            <ul className="space-y-1.5 border-t border-line px-2.5 py-2.5">
              {champ.players.map((p) => (
                <PlayerRow key={p.userId} avatar={p.avatar} pfpClass="size-6" country={p.country} captain={p.isCaptain} className="gap-2 px-1 py-0.5 text-sm">
                  <span className="truncate font-display font-bold">{p.username}</span>
                </PlayerRow>
              ))}
            </ul>
          </div>
        )}

        {f.order.filter((id) => id !== GF_RESET || resetLive).map((id) => {
          const [c, y] = POS[id];
          const pair = slots[id];
          const isGf = isGfId(id);
          return (
            <div
              key={id}
              className={cn("in-left-far absolute flex flex-col divide-y divide-line border bg-coal", isGf ? "border-gold/70" : "border-line")}
              style={{ left: x(c), top: y, width: W, height: H, "--i": c, "--s": "0.14s", "--d": `${(y >= LB ? 0.5 : 0.2) + (y % 400) / 2500}s` } as React.CSSProperties}
            >
              {pair.map((tid, i) => {
                const team = tid ? teamById(tid) : undefined;
                const picked = !!tid && clean[id] === tid;
                const winner = real(id);
                const right = !!tid && winner === tid;
                const miss = picked && winner != null && !right;
                const lost = !!clean[id] && !picked && !right;
                const live = !readOnly && !locked.includes(id) && !!team && !!pair[0] && !!pair[1];
                const Slot = live ? "button" : "div";
                return (
                  <Slot
                    key={i}
                    {...(live ? { type: "button" as const, onClick: () => onPick?.(id, team.id) } : {})}
                    className={cn(
                      "flex min-h-0 flex-1 items-center gap-2 px-2 text-left text-[13px] transition-colors",
                      right ? "bg-[color-mix(in_oklab,var(--balkan)_14%,var(--coal))] font-display font-black text-balkan-hi" : miss ? "bg-rose/15 font-display font-black text-rose-hi" : picked ? "bg-coal/55 font-display font-black text-paper" : cn("font-display font-bold", live && "hover:bg-slate"),
                      lost && "text-ash",
                      !team && "cursor-default italic text-ash",
                    )}
                  >
                    {team && (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={team.image} alt="" className={cn("size-5 rounded-full object-cover", (lost || miss) && "opacity-50")} />
                        <span className="min-w-0 flex-1 truncate">{team.name}</span>
                      </>
                    )}
                    {miss ? (
                      <span className="flex shrink-0 items-center gap-0.5 text-[10.4px] font-display font-bold" aria-label={t.pickems.missed}>
                        <X className="size-3.5" strokeWidth={3} />
                      </span>
                    ) : (
                      (picked || right) && <Check className={cn("size-4 shrink-0", !right && "text-paper/70")} aria-label={right && !picked ? t.pickems.winner : t.pickems.yourPick} />
                    )}
                  </Slot>
                );
              })}
            </div>
          );
        })}
      </div>
      </div>
    </div>
  );
}
