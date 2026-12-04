"use client";

import { WATER_TEMP_BAND } from "@/data/ranges";
import { useGreenhouse } from "./provider";

export function ProfileScreen() {
  const { data } = useGreenhouse();
  if (!data) return null;
  const { settings, source, history } = data;
  const oldest = history[0]?.recordedAt;
  const newest = history[history.length - 1]?.recordedAt;
  const spanDays =
    oldest && newest ? Math.round((new Date(newest).getTime() - new Date(oldest).getTime()) / 86_400_000) : 0;

  const waterLow = Number((settings.waterTempTarget - WATER_TEMP_BAND).toFixed(1));
  const waterHigh = Number((settings.waterTempTarget + WATER_TEMP_BAND).toFixed(1));
  const pad = (h: number) => `${String(h).padStart(2, "0")}:00`;
  const lightHours =
    settings.lightOffHour > settings.lightOnHour
      ? settings.lightOffHour - settings.lightOnHour
      : 24 - settings.lightOnHour + settings.lightOffHour;

  const rows = [
    ["Greenhouse", settings.greenhouseName],
    ["Language", settings.locale],
    ["Units", settings.units],
    ["Air range", `${settings.airTempLow}–${settings.airTempHigh} °C`],
    ["Humidity high", `${settings.humidityHigh}%`],
    ["Soil moisture low", `${settings.moistureLow}%`],
    ["Heater target", `${settings.waterTempTarget.toFixed(1)} °C (${waterLow}–${waterHigh} °C)`],
    ["Grow light schedule", `${pad(settings.lightOnHour)}–${pad(settings.lightOffHour)} (${lightHours}h/day)`],
    ["Water pH range", `${settings.phLow}–${settings.phHigh} pH`],
    ["Dissolved O₂ low", `${settings.oxygenLow} mg/L`],
    ["Ammonia high", `${settings.ammoniaHigh} mg/L`],
    ["History", `${history.length} readings across 8 sensors, ${spanDays} days`],
    ["Database", source === "supabase" ? "Supabase" : "Sample data"],
  ];

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        These values come from the settings row for this greenhouse.
      </p>
      <dl className="rounded-3xl bg-card ring-1 ring-border">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-4 border-b border-border px-4 py-3 last:border-b-0">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-right text-sm font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {source === "supabase"
          ? "Change greenhouse_name or a threshold in the Supabase settings table and the screen updates automatically."
          : "Connect Supabase and this list follows the settings table instead of the sample."}
      </p>
    </div>
  );
}
