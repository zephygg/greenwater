"use client";

import { clock, ZONE_LABEL } from "@/lib/format";
import { complianceRate } from "@/lib/stats";
import { useGreenhouse } from "./provider";

export function AlertsScreen() {
  const { data } = useGreenhouse();
  if (!data) return null;

  const uniqueParameters = new Set(data.outliers.map((item) => item.parameter)).size;
  const inRangePct = complianceRate(data.history, data.settings);

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Readings outside the safe climate and tank water ranges configured in settings.
      </p>

      <section className="grid grid-cols-3 gap-2 rounded-3xl bg-card p-3.5 ring-1 ring-border">
        <div className="px-1">
          <p className="text-[11px] text-muted-foreground">Outlier events</p>
          <p className="font-display mt-0.5 text-xl tabular-nums">{data.outliers.length}</p>
        </div>
        <div className="px-1">
          <p className="text-[11px] text-muted-foreground">Sensors affected</p>
          <p className="font-display mt-0.5 text-xl tabular-nums">{uniqueParameters}</p>
        </div>
        <div className="px-1">
          <p className="text-[11px] text-muted-foreground">In-range rate</p>
          <p className="font-display mt-0.5 text-xl tabular-nums">{inRangePct}%</p>
        </div>
      </section>

      {data.outliers.length === 0 && (
        <p className="rounded-3xl bg-card p-4 text-sm ring-1 ring-border">
          Every stored reading is inside the ranges in settings.
        </p>
      )}
      <ul className="space-y-2">
        {data.outliers.map((item) => (
          <li key={`${item.recordedAt}-${item.parameter}`} className="rounded-3xl bg-card p-4 ring-1 ring-amber">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-sm font-semibold">{item.parameter}</h2>
              <p className="font-display text-2xl tabular-nums">
                {item.value}
                <span className="ml-1 font-sans text-sm text-muted-foreground">{item.unit}</span>
              </p>
            </div>
            <p className="mt-1 text-sm text-amber">{item.note}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {clock(item.recordedAt)} · {ZONE_LABEL}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
