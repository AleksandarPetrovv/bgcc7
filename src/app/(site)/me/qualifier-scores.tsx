import { fmtNum, type QualMap, type QualPlayer } from "@/lib/data";
import type { Dict } from "@/lib/i18n/dict";
import { Tag } from "@/components/site/page";
import { cn, SCROLL_FOCUS } from "@/lib/utils";
import { Card, label } from "./cards";

export function QualifierScores({ t, maps, player }: { t: Dict; maps: QualMap[]; player: QualPlayer }) {
  return (
    <Card title={t.me.yourScores} i={3} className="lg:col-span-2" body="pt-2">
      <div tabIndex={0} role="region" aria-label={t.me.yourScores} className={cn("overflow-x-auto", SCROLL_FOCUS)}>
        <table className="w-full min-w-[28.75rem] text-sm">
          <thead>
            <tr className={cn("border-b border-line text-left", label)}>
              <th className="py-2 pr-4">{t.me.map}</th>
              <th className="py-2 pr-4 text-right">{t.me.score}</th>
              <th className="py-2 pr-4 text-right">{t.me.acc}</th>
              <th className="py-2 text-right">{t.me.mapRank}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {maps.map((m) => {
              const p = player.perf[m.id];
              return (
                <tr key={m.id}>
                  <td className="py-2.5 pr-4">
                    <span className="heading-slam mr-3 text-base">{m.slot}</span>
                    <span className="text-ash">{m.title}</span>
                  </td>
                  <td className="num py-2.5 pr-4 text-right text-base">{p ? fmtNum(p.score) : "—"}</td>
                  <td className="num py-2.5 pr-4 text-right text-ash">{p ? `${p.acc.toFixed(2)}%` : "—"}</td>
                  <td className={cn("num py-2.5 text-right", p?.placement === 1 && "text-gold-hi")}>{p ? `#${p.placement}` : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export function QualifierPlacement({ t, placement, total, cut, i = 1 }: { t: Dict; placement: number; total: number; cut: number; i?: number }) {
  return (
    <Card title={t.me.placement} i={i}>
      <div className="flex items-end gap-3">
        <span className="num text-6xl leading-[0.8] sm:text-7xl">#{placement + 1}</span>
        <span className="pb-1 text-sm text-ash">{t.me.ofN(total)}</span>
        <Tag tone={placement < cut ? "balkan" : "rose"} className="mb-1 ml-auto text-xs">
          {placement < cut ? t.me.qualified : t.me.notQualified}
        </Tag>
      </div>
      <div className="mt-4 h-1.5 bg-slate">
        <div className={cn("h-full", placement < cut ? "bg-balkan" : "bg-rose/70")} style={{ width: `${Math.max(4, 100 - (placement / Math.max(1, total - 1)) * 100)}%` }} />
      </div>
    </Card>
  );
}
