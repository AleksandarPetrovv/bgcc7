"use client";

import { Bar, BarChart, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { QualPlayer } from "@/lib/data";
import { useDict } from "./lang";
import { HEX } from "@/lib/theme";
import { tooltipStyle, xAxisLine, yAxisStyle } from "./chart-style";

export function SeedingChart({ players, cut }: { players: QualPlayer[]; cut: number }) {
  const t = useDict();
  const data = players.slice(0, cut).map((p, i) => ({ name: p.username, z: p.zSum, seed: i + 1 }));
  return (
    <div role="img" aria-label={`${t.qual.percentile}: ${data.map((d) => `${d.seed}. ${d.name} ${d.z.toFixed(2)}`).join(", ")}`} className="h-[20rem] sm:h-[26.25rem] 2xl:h-[33.75rem]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 60, left: -12 }}>
          <XAxis dataKey="name" angle={-55} textAnchor="end" interval={0} tick={{ fill: HEX.ash, fontSize: "0.6875rem", fontWeight: 700 }} {...xAxisLine} />
          <YAxis {...yAxisStyle} />
          <Tooltip
            {...tooltipStyle}
            formatter={(v) => [Number(v).toFixed(2), t.qual.percentile]}
          />
          <ReferenceLine x={data[11]?.name} stroke={HEX.rose} strokeDasharray="4 4" label={{ value: t.qual.top12, fill: HEX.roseHi, fontSize: "0.6875rem", fontWeight: 800, position: "insideTopRight" }} />
          <Bar dataKey="z" radius={0}>
            {data.map((d) => (
              <Cell key={d.name} fill={d.seed <= 3 ? HEX.rose : d.seed <= 12 ? "var(--balkan-deep)" : HEX.ash} fillOpacity={d.seed <= 12 ? 1 : 0.45} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
