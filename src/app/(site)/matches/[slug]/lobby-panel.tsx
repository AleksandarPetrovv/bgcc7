"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpDown, Check, CircleDashed, CircleDot, Copy, DoorClosed, ExternalLink, Lock, LockOpen, Map as MapIcon, MoveVertical, OctagonX, Play, Plus, RefreshCw, Send, Timer, TimerOff, Unplug, UserPlus, UserX, Users } from "lucide-react";
import { useConfirm } from "@/components/admin/form";
import { useDict } from "@/components/site/lang";
import { useSSE } from "@/components/site/use-sse";
import { useFormat } from "@/components/site/tournament";
import { lobbySize } from "@/lib/format";
import { EASE } from "@/lib/ease";
import type { Beatmap } from "@/lib/data";
import type { LobbyView } from "@/lib/bancho";
import { slotColor } from "@/lib/format-plan";
import { cn } from "@/lib/utils";
import { SlantBg } from "@/components/site/slant";
import { LOBBY_TEAM, modHi, TEAM } from "@/lib/theme";
import { osuMp } from "@/lib/links";
import { Btn, HelperMissing, IconBtn, LobbyAsk, StreamOrder, lobbyPost } from "./lobby-popups";
import { Chat } from "./lobby-chat";
import { MOD_COLOR } from "@/lib/mods";
import { nameKey } from "@/lib/names";

const TEAM_HI = { red: TEAM[1].hi, blue: TEAM[2].hi } as const;
// bancho drops !mp team commands sent back to back, so space them ~1s
// (on top of the IRC send queue in bancho-irc.ts)
const TEAM_MOVE_GAP_MS = 1000;
const modC =(m: string) => modHi(MOD_COLOR[m]) ?? "var(--ash)";

export function LobbyPanel({ slug, maps, onOpen, readOnly: viewOnly, streams = false, canSay, teamNames, startWarn = [] }: { slug: string; maps: Beatmap[]; onOpen: (open: boolean) => void; readOnly?: boolean; streams?: boolean; canSay: boolean; teamNames: [string, string]; startWarn?: string[] }) {
  const t = useDict();
  const format = useFormat();
  const [v, setV] = useState<LobbyView | null>(null);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | false>(false);
  const [copied, setCopied] = useState(false);
  const [picking, setPicking] = useState<{ slot: number; mode: "swap" | "move" } | null>(null);
  const [ask, setAsk] = useState<"start" | "abort" | "close" | null>(null);
  const [noHelper, setNoHelper] = useState(false);
  const [askKick, kickDialog] = useConfirm();
  const [order, setOrder] = useState(false);
  const [say, setSay] = useState("");
  const sayRef = useRef<HTMLInputElement>(null);
  const fill = (cmd: string) => {
    setSay(cmd);
    requestAnimationFrame(() => {
      const el = sayRef.current;
      el?.focus();
      el?.setSelectionRange(el.value.length, el.value.length);
    });
  };

  useSSE(`/api/lobby/${slug}`, (raw) => {
    try {
      const next = JSON.parse(raw) as LobbyView | null;
      if (next) setV(next);
    } catch {}
  });

  const open = v?.state === "open";
  const readOnly = viewOnly || v?.mine === false;
  useEffect(() => onOpen(open), [open, onOpen]);

  const run = (body: Record<string, unknown>) =>
    start(async () => {
      setErr(false);
      const res = await lobbyPost(slug, body);
      if (!res?.ok) {
        setErr(res?.error ?? "failed");
        if (body.act === "make" && streams) setOrder(true);
      }
    });

  if (!v || (readOnly && v.state !== "open")) return null;
  const map = v.mapId ? maps.find((m) => m.id === v.mapId) : undefined;
  const offline = v.bot !== "online";
  const link = open && v.mpId ? osuMp(v.mpId) : null;
  const base = lobbySize(format);
  const all = Array.from({ length: Math.max(v.size, base + 1) }, (_, i) => v.slots[i] ?? null);
  const targets = (i: number, mode: "swap" | "move") =>
    all.map((s, k) => k).filter((k) => k !== i && (mode === "swap" ? !!all[k] : !all[k] && (k < base || (k === base && v.spare))));
  const warn = all.flatMap((s) => (s && s.ready !== "ready" ? [`${s.name}: ${t.lobby.ready[s.ready]}`] : []));
  const seated = all.filter(Boolean).length;
  const wantOf = (s: NonNullable<LobbyView["slots"][number]>) => (s.side === 1 ? "red" : s.side === 2 ? "blue" : null);
  const wrong = all.flatMap((s, i) => (s && wantOf(s) && s.team !== wantOf(s) ? [{ slot: i, team: wantOf(s)! }] : []));
  const fixAll = () =>
    start(async () => {
      setErr(false);
      for (const [i, w] of wrong.entries()) {
        if (i > 0) await new Promise((r) => setTimeout(r, TEAM_MOVE_GAP_MS));
        const res = await lobbyPost(slug, { act: "team", slot: w.slot, team: w.team });
        if (!res?.ok) setErr(res?.error ?? "failed");
      }
    });
  const sideCol = (side: 1 | 2) => {
    const want = side === 1 ? "red" : "blue";
    const people = all.flatMap((s, i) => (s && s.side === side ? [{ s, i }] : []));
    return (
      <div className="min-w-0 bg-coal">
        <div className="flex items-center gap-2 border-b border-line px-3 py-1.5" style={{ boxShadow: `inset 0 2px 0 ${LOBBY_TEAM[want]}` }}>
          <span className="text-[max(11px,0.7rem)] font-display font-bold" style={{ color: TEAM_HI[want] }}>
            {t.lobby.side[want]}
          </span>
          <span className="min-w-0 truncate text-xs font-display font-black text-paper">{teamNames[side - 1]}</span>
        </div>
        <ul className="divide-y divide-line">
          {people.map(({ s, i }) => {
            const ok = s.team === want;
            return (
              <li key={s.name} className={cn("flex min-h-10 items-center gap-2 px-3 py-1.5", !ok && "shadow-[inset_3px_0_0_var(--gold-deep)] bg-gold/15")}>
                <span className="min-w-0 flex-1 truncate text-sm font-display font-black">{s.name}</span>
                {ok ? (
                  <span className="inline-flex items-center gap-1 text-[max(11px,0.7rem)] font-display font-bold text-ash">
                    <span className="size-1.5 rotate-45" style={{ background: LOBBY_TEAM[want] }} aria-hidden />
                    {t.lobby.side[want]}
                  </span>
                ) : (
                  <>
                    <span className="text-[max(11px,0.7rem)] font-display font-bold text-gold-hi">{t.lobby.onWrong(s.team ? t.lobby.side[s.team] : "–", t.lobby.side[want])}</span>
                    {!readOnly && (
                      <button
                        type="button"
                        disabled={pending || offline}
                        onClick={() => run({ act: "team", slot: i, team: want })}
                        className="group/mv relative isolate inline-flex h-7 items-center px-2 text-[max(11px,0.7rem)] font-display font-bold text-white disabled:opacity-50 max-sm:h-11"
                      >
                        <SlantBg className="border transition-[filter] group-hover/mv:brightness-125" style={{ background: LOBBY_TEAM[want], borderColor: LOBBY_TEAM[want] }} />
                        <span>{t.lobby.moveTo(t.lobby.side[want])}</span>
                      </button>
                    )}
                  </>
                )}
              </li>
            );
          })}
          {people.length === 0 && <li className="px-3 py-2 text-xs font-display font-bold text-ash">{t.lobby.noneHere}</li>}
        </ul>
      </div>
    );
  };
  const strangers = all.filter((s): s is NonNullable<typeof s> => !!s && s.side === null);
  if (seated < base) warn.unshift(t.lobby.fewPlayers(seated, base));
  warn.unshift(...startWarn);

  const slotBox = (s: LobbyView["slots"][number], i: number) => {
    const spareSlot = i === base;
    const locked = spareSlot && !v.spare && !s;
    return (
      <motion.div
        key={s ? `${i}-${s.name}` : `e${i}`}
        initial={{ opacity: 0, x: -8 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.3, delay: i * 0.04, ease: EASE }}
        className={cn("relative flex min-h-16 items-center gap-2 bg-coal px-3 py-2.5", spareSlot && "border-x border-dashed border-line")}
      >
        {s ? (
          <>
            <span className="absolute inset-y-0 left-0 w-1" style={{ background: s.team ? LOBBY_TEAM[s.team] : "var(--line)" }} />
            <span className="flex min-w-0 flex-1 flex-col gap-1.5">
              <span className="flex min-w-0 items-baseline gap-2">
                <span className="num w-4 shrink-0 text-[max(11px,0.7rem)] font-display font-black text-ash">{i + 1}</span>
                <span className={cn("min-w-0 truncate text-sm font-display font-black", s.team === "red" ? "text-crimson-hi" : s.team === "blue" ? "text-azure-hi" : "text-ash")}>{s.name}</span>
              </span>
              <span className="flex flex-col items-start gap-1.5 pl-6">
              <span className="flex min-w-0 flex-wrap items-center gap-1">
                <span
                  className={cn(
                    "relative isolate inline-flex items-center whitespace-nowrap px-1.5 text-[max(11px,0.7rem)] font-display font-bold leading-4",
                    s.ready === "ready" ? "text-on-fill" : s.ready === "nomap" ? "text-rose-hi" : "text-ash",
                  )}
                >
                  <SlantBg className={cn("border", s.ready === "ready" ? "border-balkan bg-balkan" : s.ready === "nomap" ? "border-rose" : "border-line")} />
                  <span className="inline-flex items-center gap-1">
                    {s.ready === "ready" && <Check className="size-3" strokeWidth={3} />}
                    {t.lobby.ready[s.ready]}
                  </span>
                </span>
                {v.freemod && (
                  <>
                    {!s.mods.includes("NF") && (
                      <span title={t.lobby.noNf} className="relative isolate px-1.5 text-[max(11px,0.7rem)] font-display font-black leading-4 text-ash">
                        <SlantBg className="border border-paper/40" />
                        <span className="inline-block line-through decoration-rose-hi decoration-2">NF</span>
                      </span>
                    )}
                    {s.mods.map((m) => (
                      <span key={m} className="relative isolate px-1.5 text-[max(11px,0.7rem)] font-display font-black leading-4" style={{ color: modC(m) }}>
                        <SlantBg className="border" style={{ borderColor: modC(m) }} />
                        <span className="inline-block">{m}</span>
                      </span>
                    ))}
                  </>
                )}
              </span>
            {!readOnly && (
              <span className="relative flex shrink-0 flex-wrap items-center gap-1 max-sm:gap-2">
                <IconBtn
                  title={t.lobby.swapTeam}
                  disabled={pending || offline}
                  onClick={() => run({ act: "team", slot: i, team: s.team === "red" ? "blue" : "red" })}
                  slantStyle={{ background: s.team === "blue" ? LOBBY_TEAM.blue : LOBBY_TEAM.red, borderColor: "transparent" }}
                  className="hover:brightness-125"
                >
                  {null}
                </IconBtn>
                {(["swap", "move"] as const).map((mode) => (
                  <IconBtn
                    key={mode}
                    title={mode === "swap" ? t.lobby.swap : t.lobby.move}
                    disabled={pending || offline || !targets(i, mode).length}
                    onClick={() => setPicking(picking?.slot === i && picking.mode === mode ? null : { slot: i, mode })}
                    className={picking?.slot === i && picking.mode === mode ? "text-paper" : ""}
                    slant={picking?.slot === i && picking.mode === mode ? "border-paper" : ""}
                  >
                    {mode === "swap" ? <ArrowUpDown className="size-3.5" /> : <MoveVertical className="size-3.5" />}
                  </IconBtn>
                ))}
                <IconBtn title={t.lobby.kick} disabled={pending || offline} onClick={() => askKick({ text: t.lobby.confirmKick(s.name), yes: t.lobby.kick, onYes: () => run({ act: "kick", slot: i }) })} className="hover:text-rose-hi" slant="group-hover/ib:border-rose">
                  <UserX className="size-3.5" />
                </IconBtn>
                <AnimatePresence>
                  {picking?.slot === i && (
                    <motion.span
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 top-full z-20 mt-1.5 flex flex-col items-end gap-1"
                    >
                      {targets(i, picking.mode).map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => {
                            setPicking(null);
                            run({ act: "move", slot: i, to: k });
                          }}
                          className="group/to num relative isolate inline-flex h-7 min-w-8 max-w-48 items-center max-sm:h-11 max-sm:min-w-11 px-2.5 text-xs font-display font-black text-paper transition-colors hover:text-ink"
                        >
                          <SlantBg className="border border-line bg-ink shadow-[3px_3px_0_0_color-mix(in_srgb,var(--rose-deep)_45%,transparent)] transition-colors group-hover/to:border-paper group-hover/to:bg-paper" />
                          <span className="inline-flex min-w-0 items-center gap-1.5">
                            <span>{k + 1}</span>
                            {all[k] && <span className="truncate">{all[k]!.name}</span>}
                          </span>
                        </button>
                      ))}
                    </motion.span>
                  )}
                </AnimatePresence>
              </span>
            )}
              </span>
            </span>
          </>
        ) : (
          <>
            <span className="num w-4 text-[max(11px,0.7rem)] font-display font-black text-ash">{i + 1}</span>
            <span className="flex-1">
              <span className={cn("relative isolate inline-flex px-1.5 text-[max(11px,0.7rem)] font-display font-bold leading-4", "text-ash")}>
                <SlantBg className={cn("border", locked ? "border-dashed border-line" : "border-line/70")} />
                <span className="inline-flex items-center gap-1">
                  {locked && <Lock className="size-3" />}
                  {locked ? t.lobby.locked : t.lobby.empty}
                </span>
              </span>
            </span>
            {spareSlot && !readOnly && (
              <IconBtn title={v.spare ? t.lobby.lockSlot : t.lobby.unlockSlot} disabled={pending || offline} onClick={() => run({ act: "spare", open: !v.spare })}>
                {v.spare ? <LockOpen className="size-3.5" /> : <Lock className="size-3.5" />}
              </IconBtn>
            )}
          </>
        )}
      </motion.div>
    );
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: EASE }}
      className="@container mb-5 border border-line bg-coal/80 xl:mb-0"
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <span className="heading-slam text-lg">{t.lobby.title}</span>
        {(() => {
          const cls = "group/st num relative isolate inline-flex min-h-7 items-center px-2 text-[max(11px,0.7rem)] font-display font-bold text-paper";
          const body = (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              {open ? (v.bot === "online" ? <CircleDot className="size-3" /> : <RefreshCw className="size-3 animate-spin" />) : v.bot === "off" ? <Unplug className="size-3" /> : <CircleDashed className="size-3" />}
              {open ? (v.bot === "online" ? v.mpId : t.lobby.status.reconnecting) : v.bot === "off" ? t.lobby.status.offline : t.lobby.status.none}
              {link && <ExternalLink className="size-3" />}
            </span>
          );
          return link ? (
            <a href={link} target="_blank" rel="noreferrer" title={t.lobby.bot[v.bot]} className={cls}>
              <SlantBg className="border border-line transition-colors group-hover/st:border-rose" />
              {body}
            </a>
          ) : (
            <span title={t.lobby.bot[v.bot]} className={cls}>
              <SlantBg className="border border-line" />
              {body}
            </span>
          );
        })()}
        {open && v.password && (
          <button
            type="button"
            onClick={() => navigator.clipboard.writeText(v.password).then(() => setCopied(true)).catch(() => {})}
            onMouseLeave={() => setCopied(false)}
            className="num inline-flex min-h-7 items-center gap-1 text-xs font-display font-black text-ash hover:text-paper max-sm:min-h-11"
            title={t.lobby.password}
          >
            {t.lobby.password} <span className="text-paper">{v.password}</span> {copied ? <Check className="size-3 text-balkan-hi" /> : <Copy className="size-3" />}
          </button>
        )}
        {err && <span className="text-xs font-black text-rose-hi">{t.lobby.failWhy[err] ?? t.lobby.failed}</span>}
        {v.past.length > 0 && (
          <span className="num order-last flex basis-full flex-wrap items-center gap-x-2 text-[max(11px,0.7rem)] font-display font-bold text-ash">
            {t.lobby.earlier}
            {v.past.map((mp) => (
              <a key={mp} href={osuMp(mp)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-paper">
                {mp} <ExternalLink className="size-2.5" />
              </a>
            ))}
          </span>
        )}
        {(!open || offline) && !readOnly && (
          <span className="ml-auto">
            <Btn tone="go" onClick={() => (v.helper === false ? setNoHelper(true) : run({ act: "make" }))} disabled={pending}>
              <Plus className="size-3.5" strokeWidth={3} /> {v.state === "closed" ? t.lobby.again : t.lobby.make}
            </Btn>
          </span>
        )}
      </div>
      {open && !readOnly && (
        <div className="space-y-2 border-b border-line px-3 py-2.5">
          <div className="grid grid-cols-[minmax(0,0.85fr)_minmax(0,1.1fr)_minmax(0,0.85fr)_minmax(0,1.6fr)] gap-2">
            <Btn wide onClick={() => fill("!mp map ")} disabled={offline}>
              <MapIcon className="size-3.5" /> {t.lobby.map}
            </Btn>
            <Btn wide onClick={() => fill("!mp addref ")} disabled={offline}>
              <UserPlus className="size-3.5" /> {t.lobby.addRef}
            </Btn>
            <Btn wide onClick={() => fill("!mp size ")} disabled={offline}>
              <Users className="size-3.5" /> {t.lobby.size}
            </Btn>
            <Btn wide onClick={() => run({ act: "invite" })} disabled={pending || offline}>
              <Send className="size-3.5" /> {t.lobby.invite}
            </Btn>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Btn wide onClick={() => run({ act: "refresh" })} disabled={pending || offline}>
              <RefreshCw className={cn("size-3.5", pending && "animate-spin")} /> {t.lobby.refresh}
            </Btn>
            <Btn wide onClick={() => fill("!mp timer ")} disabled={offline}>
              <Timer className="size-3.5" /> {t.lobby.timer}
            </Btn>
            <Btn wide onClick={() => run({ act: "aborttimer" })} disabled={pending || offline}>
              <TimerOff className="size-3.5" /> {t.lobby.stopTimer}
            </Btn>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {v.playing ? (
              <Btn wide tone="warn" onClick={() => setAsk("abort")} disabled={pending || offline}>
                <OctagonX className="size-3.5" /> {t.lobby.abort}
              </Btn>
            ) : (
              <Btn wide tone="go" onClick={() => setAsk("start")} disabled={pending || offline || !v.mapId}>
                <Play className="size-3.5 fill-current" /> {t.lobby.start}
              </Btn>
            )}
            <Btn wide tone="bad" onClick={() => setAsk("close")} disabled={pending}>
              <DoorClosed className="size-3.5" /> {t.lobby.close}
            </Btn>
          </div>
        </div>
      )}
      <AnimatePresence>
        {noHelper && <HelperMissing key="helper" onClose={() => setNoHelper(false)} />}
        {order && <StreamOrder key="order" onClose={() => setOrder(false)} />}
        {ask && (
        <LobbyAsk
          key={ask}
          kind={ask}
          warn={warn}
          onCancel={() => setAsk(null)}
          onGo={(secs) => {
            setAsk(null);
            run(ask === "start" ? { act: "start", secs } : { act: ask });
          }}
        />
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: EASE }} className="overflow-hidden">
            {wrong.length > 0 && (
              <div className="flex flex-wrap items-center gap-3 border-b border-gold/50 bg-gold/10 px-3 py-2">
                <span className="text-xs font-display font-bold text-gold-hi">{t.lobby.wrongSides(wrong.length)}</span>
                {!readOnly && (
                  <button
                    type="button"
                    disabled={pending || offline}
                    onClick={fixAll}
                    className="group/fix relative isolate ml-auto inline-flex h-8 items-center px-3 max-sm:h-11 text-xs font-display font-bold text-on-fill transition-colors hover:text-ink disabled:opacity-50"
                  >
                    <SlantBg className="border border-gold bg-gold transition-colors group-hover/fix:bg-paper" />
                    <span>{t.lobby.fixAll}</span>
                  </button>
                )}
              </div>
            )}
            <div className="grid grid-cols-2 gap-px border-b border-line bg-line">
              {sideCol(1)}
              {sideCol(2)}
              {strangers.length > 0 && (
                <div className="col-span-2 flex flex-wrap items-center gap-2 bg-coal px-3 py-1.5">
                  <span className="text-[max(11px,0.7rem)] font-display font-bold text-rose-hi">{t.lobby.notInMatch}</span>
                  {strangers.map((s) => (
                    <span key={s.name} className="text-xs font-display font-black text-paper/80">
                      {s.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="grid gap-px bg-line @4xl:grid-cols-[minmax(0,1fr)_16rem]">
              <div className="grid grid-cols-2 gap-px bg-line">
                <div className="col-span-2 grid grid-flow-col grid-cols-2 gap-px bg-line" style={{ gridTemplateRows: `repeat(${Math.ceil(base / 2)}, auto)` }}>
                  {all.slice(0, base).map((s, i) => slotBox(s, i))}
                </div>
                <div className="col-span-2 grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] bg-coal">
                  <span aria-hidden />
                  {slotBox(all[base], base)}
                  <span aria-hidden />
                </div>
                {all.slice(base + 1).map((s, k) => s && slotBox(s, base + 1 + k))}
              </div>
              <div className="relative flex min-h-24 flex-col justify-center overflow-hidden bg-coal px-4 py-3">
                {map && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={map.cover} alt="" className="absolute inset-0 size-full object-cover opacity-20" />
                )}
                <span className="relative text-[max(11px,0.7rem)] font-display font-bold text-ash">{v.playing ? t.lobby.playing : t.lobby.map}</span>
                {map && (
                  <span className="heading-slam relative text-2xl" style={{ color: modHi(slotColor(map.slot)) }}>
                    {map.slot}
                  </span>
                )}
                <span className="relative line-clamp-2 break-words text-xs font-display font-bold leading-snug text-paper/80" title={v.mapName ?? undefined}>
                  {v.mapName ?? (map ? `${map.title} [${map.version}]` : v.mapId ? `#${v.mapId}` : t.lobby.noMap)}
                </span>
                <span className="relative mt-1.5 flex flex-wrap gap-1">
                  {(v.freemod ? [...v.mods, "FM"] : v.mods.length ? v.mods : ["NM"]).map((m) => (
                    <span key={m} className="relative isolate px-1.5 text-[max(11px,0.7rem)] font-display font-black leading-5" style={{ color: modC(m) }}>
                      <SlantBg className="border" style={{ borderColor: modC(m) }} />
                      <span className="inline-block">{m}</span>
                    </span>
                  ))}
                </span>
              </div>
            </div>
            <Chat slug={slug} mpId={v.mpId} lines={v.chat} sides={new Map(v.slots.flatMap((s) => (s?.team ? [[nameKey(s.name), s.team] as const] : [])))} disabled={offline} text={say} setText={setSay} inputRef={sayRef} readOnly={readOnly} canSay={canSay} />
          </motion.div>
        )}
      </AnimatePresence>
      {kickDialog}
    </motion.section>
  );
}
