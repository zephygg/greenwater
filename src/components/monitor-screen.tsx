"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Activity, Bot, Droplets, FlaskConical, Gauge, Sprout, SunMedium, Thermometer, Waves } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WATER_TEMP_BAND } from "@/data/ranges";
import type { Reading } from "@/data/types";
import { clock, shift, ZONE_LABEL } from "@/lib/format";
import { complianceRate, countReadingWarnings, dewPointC, seriesStats, vpdKpa } from "@/lib/stats";
import { formatTempRange, tempUnit, toDisplayTemp } from "@/lib/units";
import { useGreenhouse } from "./provider";

type TrendMetric = "air" | "water" | "oxygen";

export function MonitorScreen() {
  const { data, offline } = useGreenhouse();
  const [trend, setTrend] = useState<TrendMetric>("air");
  if (!data) return null;

  const { current, history, settings, devices, source } = data;
  const { units } = settings;
  const tUnit = tempUnit(units);
  const earlier = history[history.length - 2];

  const waterLow = Number((settings.waterTempTarget - WATER_TEMP_BAND).toFixed(1));
  const waterHigh = Number((settings.waterTempTarget + WATER_TEMP_BAND).toFixed(1));
  const activeWarnings = countReadingWarnings(current, settings);
  const activeDevices = devices.filter((device) => device.on).length;
  const inRangePct = complianceRate(history, settings);
  const currentVpd = vpdKpa(current.airTemp, current.humidity);
  const currentDew = toDisplayTemp(dewPointC(current.airTemp, current.humidity), units, 1);

  const airSeries = history.map((r) => toDisplayTemp(r.airTemp, units, 1));
  const waterSeries = history.map((r) => toDisplayTemp(r.waterTemp, units, 1));
  const airStats = seriesStats(airSeries, 1);
  const humidityStats = seriesStats(history.map((r) => r.humidity), 0);
  const moistureStats = seriesStats(history.map((r) => r.moisture), 0);
  const lightStats = seriesStats(history.map((r) => r.light), 0);
  const waterStats = seriesStats(waterSeries, 1);
  const phStats = seriesStats(history.map((r) => r.waterPh), 2);
  const oxygenStats = seriesStats(history.map((r) => r.dissolvedOxygen), 1);
  const ammoniaStats = seriesStats(history.map((r) => r.ammonia), 2);

  const curAir = toDisplayTemp(current.airTemp, units, 1);
  const prevAir = earlier ? toDisplayTemp(earlier.airTemp, units, 1) : undefined;
  const curWater = toDisplayTemp(current.waterTemp, units, 1);
  const prevWater = earlier ? toDisplayTemp(earlier.waterTemp, units, 1) : undefined;

  const trendConfig = {
    air: {
      title: `Air temperature (${tUnit}), last 8 days`,
      unit: tUnit,
      color: "#4fb3a9",
      min: toDisplayTemp(15, units, 0),
      max: toDisplayTemp(50, units, 0),
      stats: airStats,
      pick: (row: Reading) => toDisplayTemp(row.airTemp, units, 1),
      warn: (row: Reading) => row.airTemp < settings.airTempLow || row.airTemp > settings.airTempHigh,
    },
    water: {
      title: `Tank water temperature (${tUnit}), last 8 days`,
      unit: tUnit,
      color: "#7ca9e0",
      min: toDisplayTemp(18, units, 0),
      max: toDisplayTemp(30, units, 0),
      stats: waterStats,
      pick: (row: Reading) => toDisplayTemp(row.waterTemp, units, 1),
      warn: (row: Reading) => row.waterTemp < waterLow || row.waterTemp > waterHigh,
    },
    oxygen: {
      title: "Dissolved oxygen (mg/L), last 8 days",
      unit: "mg/L",
      color: "#9ed968",
      min: 4,
      max: 9.5,
      stats: oxygenStats,
      pick: (row: Reading) => row.dissolvedOxygen,
      warn: (row: Reading) => row.dissolvedOxygen < settings.oxygenLow,
    },
  }[trend];

  const hasTrendOutlier = history.some(trendConfig.warn);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {offline ? `Last synced ${clock(current.recordedAt)}` : `Updated ${clock(current.recordedAt)}`} · {ZONE_LABEL}
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            href="/devices"
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs ring-1 ${
              settings.autoMode
                ? "bg-primary/15 text-primary ring-primary/40"
                : "bg-card text-muted-foreground ring-border"
            }`}
          >
            <Bot className="size-3.5" />
            {settings.autoMode ? "Auto mode" : "Manual mode"}
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1 text-xs ring-1 ring-border">
            <span className={`size-2 rounded-full ${offline || activeWarnings > 0 ? "bg-amber" : "bg-leaf"}`} />
            {offline
              ? "Offline · sync paused"
              : activeWarnings > 0
                ? `${activeWarnings} sensor${activeWarnings > 1 ? "s" : ""} out of range`
                : "All 8 sensors nominal"}
          </span>
        </div>
      </div>

      <section className="grid grid-cols-2 gap-2 rounded-3xl bg-card p-3.5 ring-1 ring-border sm:grid-cols-4">
        <MiniStat label="8d in-range" value={`${inRangePct}%`} sub={`${history.length} samples`} />
        <MiniStat
          label="Active switches"
          value={`${activeDevices} / ${devices.length}`}
          sub={settings.autoMode ? "Driven by Auto rules" : "Manual switches"}
        />
        <MiniStat label="Vapor deficit" value={`${currentVpd.toFixed(2)} kPa`} sub="Ideal 0.6–1.2" />
        <MiniStat
          label="Dew point"
          value={`${currentDew.toFixed(1)} ${tUnit}`}
          sub={`Source: ${source === "supabase" ? "Supabase" : "Sample"}`}
        />
      </section>

      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <h2 className="text-xs font-medium tracking-wider text-muted-foreground uppercase">Climate & Grow Bed</h2>
          <span className="text-xs text-muted-foreground">Canopy & media sensors</span>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tile
            label="Air"
            value={curAir.toFixed(1)}
            unit={tUnit}
            tint="#9ed968"
            icon={<Thermometer className="size-3.5" />}
            warn={current.airTemp < settings.airTempLow || current.airTemp > settings.airTempHigh}
            delta={shift(curAir, prevAir)}
            sub={airStats ? `Avg ${airStats.avg} · ${formatTempRange(settings.airTempLow, settings.airTempHigh, units)}` : undefined}
          />
          <Tile
            label="Humidity"
            value={current.humidity.toFixed(0)}
            unit="%"
            tint="#7ca9e0"
            icon={<Droplets className="size-3.5" />}
            warn={current.humidity > settings.humidityHigh}
            delta={shift(current.humidity, earlier?.humidity, 0)}
            sub={humidityStats ? `Avg ${humidityStats.avg}% · ≤${settings.humidityHigh}%` : undefined}
          />
          <Tile
            label="Soil"
            value={current.moisture.toFixed(0)}
            unit="%"
            tint="#4fb3a9"
            icon={<Sprout className="size-3.5" />}
            warn={current.moisture < settings.moistureLow}
            delta={shift(current.moisture, earlier?.moisture, 0)}
            sub={moistureStats ? `Avg ${moistureStats.avg}% · ≥${settings.moistureLow}%` : undefined}
          />
          <Tile
            label="Light"
            value={current.light.toFixed(0)}
            unit="klux"
            tint="#e8a33d"
            icon={<SunMedium className="size-3.5" />}
            delta={shift(current.light, earlier?.light, 0)}
            sub={lightStats ? `Peak ${lightStats.max} klux` : undefined}
          />
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <h2 className="text-xs font-medium tracking-wider text-muted-foreground uppercase">Ranchu Tank & Water Loop</h2>
          <span className="text-xs text-muted-foreground">
            Target {toDisplayTemp(settings.waterTempTarget, units, 1)} {tUnit}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tile
            label="Water"
            value={curWater.toFixed(1)}
            unit={tUnit}
            tint="#4fb3a9"
            icon={<Waves className="size-3.5" />}
            warn={current.waterTemp < waterLow || current.waterTemp > waterHigh}
            delta={shift(curWater, prevWater)}
            sub={waterStats ? `Avg ${waterStats.avg} · ${formatTempRange(waterLow, waterHigh, units)}` : undefined}
          />
          <Tile
            label="Water pH"
            value={current.waterPh.toFixed(2)}
            unit="pH"
            tint="#9ed968"
            icon={<FlaskConical className="size-3.5" />}
            warn={current.waterPh < settings.phLow || current.waterPh > settings.phHigh}
            delta={shift(current.waterPh, earlier?.waterPh, 2)}
            sub={phStats ? `Avg ${phStats.avg} · ${settings.phLow}–${settings.phHigh}` : undefined}
          />
          <Tile
            label="Oxygen"
            value={current.dissolvedOxygen.toFixed(1)}
            unit="mg/L"
            tint="#7ca9e0"
            icon={<Activity className="size-3.5" />}
            warn={current.dissolvedOxygen < settings.oxygenLow}
            delta={shift(current.dissolvedOxygen, earlier?.dissolvedOxygen)}
            sub={oxygenStats ? `Avg ${oxygenStats.avg} · ≥${settings.oxygenLow}` : undefined}
          />
          <Tile
            label="Ammonia"
            value={current.ammonia.toFixed(2)}
            unit="mg/L"
            tint="#e8a33d"
            icon={<Gauge className="size-3.5" />}
            warn={current.ammonia > settings.ammoniaHigh}
            delta={shift(current.ammonia, earlier?.ammonia, 2)}
            sub={ammoniaStats ? `Max ${ammoniaStats.max} · ≤${settings.ammoniaHigh}` : undefined}
          />
        </div>
      </div>

      <section className="rounded-3xl bg-card p-4 ring-1 ring-border">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">{trendConfig.title}</h2>
          <div className="flex items-center gap-1.5">
            <div className="flex rounded-xl bg-background p-0.5 ring-1 ring-border">
              {(
                [
                  ["air", "Air"],
                  ["water", "Water"],
                  ["oxygen", "O₂"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTrend(key)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium ${trend === key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/history">History</Link>
            </Button>
          </div>
        </div>

        <div className="mt-3 flex gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-4" style={{ backgroundColor: trendConfig.color }} /> Series
          </span>
          {hasTrendOutlier && (
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-amber" /> Outside range
            </span>
          )}
        </div>

        <TrendChart
          history={history}
          pick={trendConfig.pick}
          warn={trendConfig.warn}
          min={trendConfig.min}
          max={trendConfig.max}
          color={trendConfig.color}
          label={trendConfig.title}
        />

        {trendConfig.stats && (
          <div className="mt-3 grid grid-cols-4 gap-2 border-t border-border pt-3 text-center">
            <StatCell label="Min" value={`${trendConfig.stats.min} ${trendConfig.unit}`} />
            <StatCell label="Avg" value={`${trendConfig.stats.avg} ${trendConfig.unit}`} />
            <StatCell label="Max" value={`${trendConfig.stats.max} ${trendConfig.unit}`} />
            <StatCell label="Swing Δ" value={`${trendConfig.stats.swing} ${trendConfig.unit}`} />
          </div>
        )}
      </section>

      <p className="text-xs leading-relaxed text-muted-foreground">
        {source === "supabase"
          ? "Live mode: numbers poll Supabase every 3 seconds. Edit the newest row in Table Editor and watch tiles, alerts, and automatic devices react."
          : "Sample mode: showing this account’s built-in greenhouse. Add Supabase keys in .env.local to sync with the console."}
      </p>
    </div>
  );
}

function MiniStat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="px-1.5 py-0.5">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="font-display mt-0.5 text-lg leading-tight tabular-nums">{value}</p>
      <p className="text-[11px] text-muted-foreground">{sub}</p>
    </div>
  );
}

function StatCell({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-xs font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function Tile({
  label,
  value,
  unit,
  icon,
  tint,
  warn,
  delta,
  sub,
}: {
  label: string;
  value: string;
  unit: string;
  icon: ReactNode;
  tint: string;
  warn?: boolean;
  delta: string | null;
  sub?: string;
}) {
  return (
    <article className={`rounded-3xl bg-card p-3.5 ring-1 ${warn ? "ring-amber" : "ring-border"}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="grid size-7 place-items-center rounded-lg"
            style={{ backgroundColor: `${tint}22`, color: tint }}
          >
            {icon}
          </span>
          <span className="text-xs text-muted-foreground">{label}</span>
        </div>
        {delta && <span className="text-xs text-muted-foreground tabular-nums">{delta}</span>}
      </div>
      <p className="font-display mt-3 text-3xl leading-none tabular-nums">
        {value}
        <span className="ml-1 font-sans text-sm text-muted-foreground">{unit}</span>
      </p>
      {sub && <p className="mt-1.5 text-[11px] text-muted-foreground tabular-nums">{sub}</p>}
    </article>
  );
}

function TrendChart({
  history,
  pick,
  warn,
  min,
  max,
  color,
  label,
}: {
  history: Reading[];
  pick: (row: Reading) => number;
  warn: (row: Reading) => boolean;
  min: number;
  max: number;
  color: string;
  label: string;
}) {
  const width = 320;
  const height = 112;
  const points = history.map((row, index) => {
    const val = Math.min(max, Math.max(min, pick(row)));
    const x = history.length === 1 ? width / 2 : (index / (history.length - 1)) * width;
    const y = height - ((val - min) / (max - min)) * (height - 12) - 6;
    return { x, y, flagged: warn(row), at: row.recordedAt };
  });
  const path = points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(" ");

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="mt-2 h-auto w-full" role="img" aria-label={label}>
      <path d={path} fill="none" stroke={color} strokeWidth="2" />
      {points
        .filter((point) => point.flagged)
        .map((point) => (
          <circle key={point.at} cx={point.x} cy={point.y} r="4" fill="#e8a33d" />
        ))}
    </svg>
  );
}
