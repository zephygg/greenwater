"use client";

import { clock, dayKey, ZONE_LABEL } from "@/lib/format";
import { summarizeFeedings } from "@/lib/stats";
import { useGreenhouse } from "./provider";
import { TipsScreen } from "./tips-screen";

export function CareScreen() {
  const { data } = useGreenhouse();
  if (!data) return null;
  const feedings = [...data.feedings].reverse();
  const latest = feedings[0];
  const fedToday = latest ? dayKey(latest.fedAt) === dayKey(new Date().toISOString()) : false;
  const summary = summarizeFeedings(data.feedings);
  const ammoniaWarn = data.current.ammonia > data.settings.ammoniaHigh;

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        The feeding log is the extra feature. Leftover food becomes ammonia. Check today’s meal and water ammonia before feeding again.
      </p>
      <section className={`rounded-3xl p-4 ring-1 ${fedToday ? "bg-card ring-amber" : "bg-card ring-border"}`}>
        <p className="text-xs text-muted-foreground">Today · {ZONE_LABEL}</p>
        <h2 className="font-display mt-1 text-2xl">{fedToday ? "Already fed today" : "Not fed yet today"}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {fedToday
            ? "Another feeding would leave food in the tank. Wait until the next meal."
            : "The last stored meal was on another day."}
        </p>
        {latest && (
          <p className="mt-3 text-sm">
            Last meal: {latest.grams} g · {clock(latest.fedAt)}
          </p>
        )}
      </section>

      <section className="grid grid-cols-2 gap-2 rounded-3xl bg-card p-3.5 ring-1 ring-border sm:grid-cols-4">
        <CareStat label="Meals logged" value={`${summary.meals}`} sub="Stored rows" />
        <CareStat label="Total feed" value={`${summary.totalGrams} g`} sub={`Avg ${summary.avgGrams} g/meal`} />
        <CareStat
          label="Mean interval"
          value={summary.avgIntervalHours !== null ? `${summary.avgIntervalHours} h` : "—"}
          sub="Between meals"
        />
        <CareStat
          label="Tank ammonia"
          value={`${data.current.ammonia.toFixed(2)} mg/L`}
          sub={ammoniaWarn ? `Above ${data.settings.ammoniaHigh} mg/L` : `Safe ≤ ${data.settings.ammoniaHigh}`}
          warn={ammoniaWarn}
        />
      </section>

      {feedings.length === 0 ? (
        <p className="rounded-3xl bg-card p-4 text-sm ring-1 ring-border">No feedings are stored yet.</p>
      ) : (
        <ul className="space-y-2">
          {feedings.map((row) => (
            <li key={row.fedAt} className="rounded-3xl bg-card px-4 py-3 ring-1 ring-border">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm font-medium">{row.grams} g</p>
                <p className="text-xs text-muted-foreground">{clock(row.fedAt)}</p>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{row.note}</p>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">
        {data.source === "supabase"
          ? "Change a row in the Supabase feedings table, then refresh."
          : "This list is the sample log. Connect Supabase to read the table instead."}
      </p>
      <TipsScreen />
    </div>
  );
}

function CareStat({ label, value, sub, warn }: { label: string; value: string; sub: string; warn?: boolean }) {
  return (
    <div className="px-1.5 py-0.5">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className={`font-display mt-0.5 text-lg leading-tight tabular-nums ${warn ? "text-amber" : ""}`}>{value}</p>
      <p className="text-[11px] text-muted-foreground">{sub}</p>
    </div>
  );
}
