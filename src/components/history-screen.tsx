"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WATER_TEMP_BAND } from "@/data/ranges";
import type { Reading } from "@/data/types";
import { clock } from "@/lib/format";
import { complianceRate, seriesStats, vpdKpa } from "@/lib/stats";
import { formatTempRange, tempUnit, toDisplayTemp } from "@/lib/units";
import { useGreenhouse } from "./provider";

type Period = "day" | "week";
type Group = "all" | "climate" | "water";

export function HistoryScreen() {
  const { data } = useGreenhouse();
  const [period, setPeriod] = useState<Period>("week");
  const [group, setGroup] = useState<Group>("all");
  if (!data) return null;

  const { settings } = data;
  const { units } = settings;
  const tUnit = tempUnit(units);

  const hours = period === "day" ? 24 : 24 * 7;
  const newestMs = data.history.length > 0 ? new Date(data.history[data.history.length - 1].recordedAt).getTime() : Date.now();
  const cutoff = newestMs - hours * 60 * 60 * 1000;
  const rows = data.history.filter((row) => new Date(row.recordedAt).getTime() >= cutoff);

  const inRangePct = complianceRate(rows, settings);
  const avgVpd = seriesStats(
    rows.map((r) => vpdKpa(r.airTemp, r.humidity)),
    2,
  )?.avg;
  const peakLight = seriesStats(
    rows.map((r) => r.light),
    0,
  )?.max;
  const waterLow = Number((settings.waterTempTarget - WATER_TEMP_BAND).toFixed(1));
  const waterHigh = Number((settings.waterTempTarget + WATER_TEMP_BAND).toFixed(1));

  const showClimate = group === "all" || group === "climate";
  const showWater = group === "all" || group === "water";

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Day shows 24 hours of samples. Week shows 7 days.
        </p>
        <Button asChild variant="ghost" size="sm">
          <Link href="/monitor">
            <ArrowLeft className="mr-1 size-3.5" /> Dashboard
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <PeriodButton current={period} value="day" onPick={setPeriod} />
        <PeriodButton current={period} value="week" onPick={setPeriod} />
      </div>

      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-card p-1 ring-1 ring-border">
        {(
          [
            ["all", "All sensors"],
            ["climate", "Climate & bed"],
            ["water", "Tank & water"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setGroup(key)}
            className={`rounded-xl px-2.5 py-1.5 text-xs font-medium ${group === key ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="rounded-3xl bg-card p-4 text-sm ring-1 ring-border">No readings in this period.</p>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-2 rounded-3xl bg-card p-3.5 ring-1 ring-border sm:grid-cols-4">
            <SummaryMetric label="Readings" value={`${rows.length}`} sub={period === "day" ? "24h window" : "7d window"} />
            <SummaryMetric label="In-range rate" value={`${inRangePct}%`} sub="All 8 parameters" />
            <SummaryMetric label="Mean VPD" value={`${(avgVpd ?? 0).toFixed(2)} kPa`} sub="Canopy balance" />
            <SummaryMetric label="Peak light" value={`${peakLight ?? 0} klux`} sub="Daylight max" />
          </section>

          {showClimate && (
            <>
              <ChartCard
                title="Air temperature"
                unit={tUnit}
                rows={rows}
                pick={(row) => toDisplayTemp(row.airTemp, units, 1)}
                min={toDisplayTemp(15, units, 0)}
                max={toDisplayTemp(50, units, 0)}
                digits={1}
                color="#4fb3a9"
                safeRange={formatTempRange(settings.airTempLow, settings.airTempHigh, units)}
                warn={(row) => row.airTemp < settings.airTempLow || row.airTemp > settings.airTempHigh}
              />
              <ChartCard
                title="Air humidity"
                unit="%"
                rows={rows}
                pick={(row) => row.humidity}
                min={40}
                max={100}
                digits={0}
                color="#7ca9e0"
                safeRange={`≤ ${settings.humidityHigh}%`}
                warn={(row) => row.humidity > settings.humidityHigh}
              />
              <ChartCard
                title="Grow-bed soil moisture"
                unit="%"
                rows={rows}
                pick={(row) => row.moisture}
                min={20}
                max={80}
                digits={0}
                color="#9ed968"
                safeRange={`≥ ${settings.moistureLow}%`}
                warn={(row) => row.moisture < settings.moistureLow}
              />
            </>
          )}

          {showWater && (
            <>
              <ChartCard
                title="Tank water temperature"
                unit={tUnit}
                rows={rows}
                pick={(row) => toDisplayTemp(row.waterTemp, units, 1)}
                min={toDisplayTemp(18, units, 0)}
                max={toDisplayTemp(30, units, 0)}
                digits={1}
                color="#4fb3a9"
                safeRange={formatTempRange(waterLow, waterHigh, units)}
                warn={(row) => row.waterTemp < waterLow || row.waterTemp > waterHigh}
              />
              <ChartCard
                title="Water pH"
                unit="pH"
                rows={rows}
                pick={(row) => row.waterPh}
                min={6.2}
                max={8.0}
                digits={2}
                color="#9ed968"
                safeRange={`${settings.phLow}–${settings.phHigh} pH`}
                warn={(row) => row.waterPh < settings.phLow || row.waterPh > settings.phHigh}
              />
              <ChartCard
                title="Dissolved oxygen"
                unit="mg/L"
                rows={rows}
                pick={(row) => row.dissolvedOxygen}
                min={4}
                max={9.5}
                digits={1}
                color="#7ca9e0"
                safeRange={`≥ ${settings.oxygenLow} mg/L`}
                warn={(row) => row.dissolvedOxygen < settings.oxygenLow}
              />
              <ChartCard
                title="Ammonia (NH₃)"
                unit="mg/L"
                rows={rows}
                pick={(row) => row.ammonia}
                min={0}
                max={0.5}
                digits={2}
                color="#e8a33d"
                safeRange={`≤ ${settings.ammoniaHigh} mg/L`}
                warn={(row) => row.ammonia > settings.ammoniaHigh}
              />
            </>
          )}

          <section className="overflow-x-auto rounded-3xl bg-card ring-1 ring-border">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="px-4 py-2.5 font-medium">Time (Atyrau)</th>
                  <th className="px-3 py-2.5 text-right font-medium">Air ({tUnit})</th>
                  <th className="px-3 py-2.5 text-right font-medium">Hum (%)</th>
                  <th className="px-3 py-2.5 text-right font-medium">Soil (%)</th>
                  <th className="px-3 py-2.5 text-right font-medium">Water ({tUnit})</th>
                  <th className="px-3 py-2.5 text-right font-medium">pH</th>
                  <th className="px-3 py-2.5 text-right font-medium">O₂ (mg/L)</th>
                  <th className="px-4 py-2.5 text-right font-medium">NH₃ (mg/L)</th>
                </tr>
              </thead>
              <tbody>
                {[...rows].reverse().map((row) => (
                  <tr key={row.recordedAt} className="border-b border-border last:border-b-0">
                    <td className="px-4 py-2.5 whitespace-nowrap text-muted-foreground">{clock(row.recordedAt)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{toDisplayTemp(row.airTemp, units, 1).toFixed(1)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{row.humidity.toFixed(0)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{row.moisture.toFixed(0)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{toDisplayTemp(row.waterTemp, units, 1).toFixed(1)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{row.waterPh.toFixed(2)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{row.dissolvedOxygen.toFixed(1)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{row.ammonia.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}

function SummaryMetric({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="px-1.5 py-0.5">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="font-display mt-0.5 text-lg leading-tight tabular-nums">{value}</p>
      <p className="text-[11px] text-muted-foreground">{sub}</p>
    </div>
  );
}

function PeriodButton({
  current,
  value,
  onPick,
}: {
  current: Period;
  value: Period;
  onPick: (value: Period) => void;
}) {
  const on = current === value;
  return (
    <button
      type="button"
      onClick={() => onPick(value)}
      className={`rounded-2xl px-3 py-2 text-sm font-medium ring-1 ${on ? "bg-primary text-primary-foreground ring-primary" : "bg-card text-foreground ring-border"}`}
    >
      {value === "day" ? "Day (24h)" : "Week (7d)"}
    </button>
  );
}

function ChartCard({
  title,
  unit,
  rows,
  pick,
  min,
  max,
  digits,
  color,
  safeRange,
  warn,
}: {
  title: string;
  unit: string;
  rows: Reading[];
  pick: (row: Reading) => number;
  min: number;
  max: number;
  digits: number;
  color: string;
  safeRange: string;
  warn: (row: Reading) => boolean;
}) {
  const width = 320;
  const height = 96;
  const values = rows.map(pick);
  const stats = seriesStats(values, digits);
  const mid = Number(((max + min) / 2).toFixed(digits));
  const points = rows.map((row, index) => {
    const val = Math.min(max, Math.max(min, pick(row)));
    const x = rows.length === 1 ? width / 2 : (index / (rows.length - 1)) * width;
    const y = height - ((val - min) / (max - min)) * (height - 12) - 6;
    return { x, y, flagged: warn(row), at: row.recordedAt };
  });
  const path = points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(" ");
  const last = values[values.length - 1];
  const firstLabel = clock(rows[0].recordedAt);
  const midLabel = clock(rows[Math.floor(rows.length / 2)].recordedAt);
  const lastLabel = clock(rows[rows.length - 1].recordedAt);

  return (
    <section className="rounded-3xl bg-card p-4 ring-1 ring-border">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">
            {title} <span className="font-normal text-muted-foreground">({unit})</span>
          </h2>
          <p className="text-[11px] text-muted-foreground">Safe range: {safeRange}</p>
        </div>
        <p className="font-display text-2xl tabular-nums">
          {last.toFixed(digits)}
          <span className="ml-1 font-sans text-sm text-muted-foreground">{unit}</span>
        </p>
      </div>
      <div className="mt-2.5 flex items-center gap-2">
        <div className="flex h-24 w-14 shrink-0 flex-col justify-between text-right text-[10px] text-muted-foreground tabular-nums">
          <span>
            {max} {unit}
          </span>
          <span>
            {mid} {unit}
          </span>
          <span>
            {min} {unit}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <svg viewBox={`0 0 ${width} ${height}`} className="h-24 w-full" role="img" aria-label={`${title} chart`}>
            <line x1="0" y1="6" x2={width} y2="6" stroke="#2a3d32" strokeDasharray="3 3" strokeWidth="1" />
            <line x1="0" y1={height / 2} x2={width} y2={height / 2} stroke="#2a3d32" strokeDasharray="2 4" strokeWidth="1" />
            <line x1="0" y1={height - 6} x2={width} y2={height - 6} stroke="#2a3d32" strokeDasharray="3 3" strokeWidth="1" />
            <path d={path} fill="none" stroke={color} strokeWidth="2" />
            {points
              .filter((point) => point.flagged)
              .map((point) => (
                <circle key={point.at} cx={point.x} cy={point.y} r="3.5" fill="#e8a33d" />
              ))}
          </svg>
        </div>
      </div>
      <div className="mt-1 flex justify-between pl-16 text-[10px] text-muted-foreground tabular-nums">
        <span>{firstLabel}</span>
        <span>{midLabel}</span>
        <span>{lastLabel}</span>
      </div>
      {stats && (
        <div className="mt-2.5 grid grid-cols-4 gap-2 border-t border-border pt-2.5 text-center text-xs">
          <div>
            <p className="text-[10px] text-muted-foreground">Min</p>
            <p className="font-medium tabular-nums">
              {stats.min.toFixed(digits)} {unit}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-muted-foreground">Avg</p>
            <p className="font-medium tabular-nums">
              {stats.avg.toFixed(digits)} {unit}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-muted-foreground">Max</p>
            <p className="font-medium tabular-nums">
              {stats.max.toFixed(digits)} {unit}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-muted-foreground">Swing Δ</p>
            <p className="font-medium tabular-nums">
              {stats.swing.toFixed(digits)} {unit}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
