"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import type { Units } from "@/data/types";
import { useGreenhouse } from "./provider";

const HOURS = Array.from({ length: 24 }, (_, h) => h);

function padHour(h: number) {
  return `${String(h).padStart(2, "0")}:00`;
}

export function ProfileScreen() {
  const { data, saveSettings } = useGreenhouse();

  const [greenhouseName, setGreenhouseName] = useState("");
  const [locale, setLocale] = useState("English");
  const [units, setUnits] = useState<Units>("metric");
  const [autoMode, setAutoMode] = useState(false);

  const [airTempLow, setAirTempLow] = useState("");
  const [airTempHigh, setAirTempHigh] = useState("");
  const [humidityHigh, setHumidityHigh] = useState("");
  const [moistureLow, setMoistureLow] = useState("");

  const [waterTempTarget, setWaterTempTarget] = useState("");
  const [lightOnHour, setLightOnHour] = useState(7);
  const [lightOffHour, setLightOffHour] = useState(19);
  const [phLow, setPhLow] = useState("");
  const [phHigh, setPhHigh] = useState("");
  const [oxygenLow, setOxygenLow] = useState("");
  const [ammoniaHigh, setAmmoniaHigh] = useState("");

  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const settings = data?.settings;
  const settingsKey = settings
    ? [
        settings.greenhouseName,
        settings.locale,
        settings.units,
        settings.autoMode,
        settings.airTempLow,
        settings.airTempHigh,
        settings.humidityHigh,
        settings.moistureLow,
        settings.waterTempTarget,
        settings.lightOnHour,
        settings.lightOffHour,
        settings.phLow,
        settings.phHigh,
        settings.oxygenLow,
        settings.ammoniaHigh,
      ].join("|")
    : "";

  useEffect(() => {
    if (!settings) return;
    setGreenhouseName(settings.greenhouseName);
    setLocale(settings.locale);
    setUnits(settings.units);
    setAutoMode(settings.autoMode);
    setAirTempLow(String(settings.airTempLow));
    setAirTempHigh(String(settings.airTempHigh));
    setHumidityHigh(String(settings.humidityHigh));
    setMoistureLow(String(settings.moistureLow));
    setWaterTempTarget(String(settings.waterTempTarget));
    setLightOnHour(settings.lightOnHour);
    setLightOffHour(settings.lightOffHour);
    setPhLow(String(settings.phLow));
    setPhHigh(String(settings.phHigh));
    setOxygenLow(String(settings.oxygenLow));
    setAmmoniaHigh(String(settings.ammoniaHigh));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsKey]);

  if (!data || !settings) return null;

  const { source, history } = data;
  const oldest = history[0]?.recordedAt;
  const newest = history[history.length - 1]?.recordedAt;
  const spanDays =
    oldest && newest ? Math.round((new Date(newest).getTime() - new Date(oldest).getTime()) / 86_400_000) : 0;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setProblem(null);
    setSavedNotice(null);

    const rawFields: Array<[string, string]> = [
      ["Air low (°C)", airTempLow],
      ["Air high (°C)", airTempHigh],
      ["Humidity high (%)", humidityHigh],
      ["Soil moisture low (%)", moistureLow],
      ["Heater target (°C)", waterTempTarget],
      ["Water pH low", phLow],
      ["Water pH high", phHigh],
      ["Oxygen low (mg/L)", oxygenLow],
      ["Ammonia high (mg/L)", ammoniaHigh],
    ];

    for (const [label, str] of rawFields) {
      if (str.trim() === "" || Number.isNaN(Number(str))) {
        setProblem(`Enter a valid number for ${label}.`);
        setPending(false);
        return;
      }
    }

    const parsed = {
      airTempLow: Number(airTempLow),
      airTempHigh: Number(airTempHigh),
      humidityHigh: Number(humidityHigh),
      moistureLow: Number(moistureLow),
      waterTempTarget: Number(waterTempTarget),
      phLow: Number(phLow),
      phHigh: Number(phHigh),
      oxygenLow: Number(oxygenLow),
      ammoniaHigh: Number(ammoniaHigh),
    };

    try {
      await saveSettings({
        greenhouseName,
        locale,
        units,
        autoMode,
        ...parsed,
        lightOnHour,
        lightOffHour,
      });
      setSavedNotice(
        autoMode
          ? "Saved — automatic device rules and alerts updated immediately."
          : "Saved — thresholds, schedule, and units updated.",
      );
      window.setTimeout(() => setSavedNotice(null), 3500);
    } catch (caught) {
      setProblem(caught instanceof Error ? caught.message : "Settings did not save.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Configure thresholds, grow-light schedule, and display units. Automatic mode and alerts apply saved thresholds immediately.
      </p>

      {problem && (
        <div className="rounded-2xl bg-[#3a2412] px-4 py-3 text-sm text-amber ring-1 ring-amber" role="alert">
          {problem}
        </div>
      )}
      {savedNotice && (
        <div className="rounded-2xl bg-[#182c21] px-4 py-3 text-sm text-leaf ring-1 ring-leaf/50" role="status">
          {savedNotice}
        </div>
      )}

      {/* General & Units */}
      <section className="space-y-3 rounded-3xl bg-card p-4 ring-1 ring-border">
        <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          General, Mode &amp; Units
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Greenhouse name">
            <input
              type="text"
              value={greenhouseName}
              onChange={(e) => setGreenhouseName(e.target.value)}
              className="w-full rounded-xl bg-background px-3 py-2 text-sm ring-1 ring-border outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </Field>
          <Field label="Language">
            <select
              value={locale}
              onChange={(e) => setLocale(e.target.value)}
              className="w-full rounded-xl bg-background px-3 py-2 text-sm ring-1 ring-border outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="English">English</option>
              <option value="Русский">Русский</option>
              <option value="Қазақша">Қазақша</option>
            </select>
          </Field>
          <Field label="Temperature units">
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-background p-1 ring-1 ring-border">
              {(
                [
                  ["metric", "Metric (°C)"],
                  ["imperial", "Imperial (°F)"],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setUnits(val)}
                  className={`rounded-lg py-1.5 text-xs font-medium ${units === val ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Automation mode">
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-background p-1 ring-1 ring-border">
              {(
                [
                  [false, "Manual"],
                  [true, "Automatic"],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setAutoMode(val)}
                  className={`rounded-lg py-1.5 text-xs font-medium ${autoMode === val ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </Field>
        </div>
      </section>

      {/* Climate & Soil Thresholds */}
      <section className="space-y-3 rounded-3xl bg-card p-4 ring-1 ring-border">
        <div>
          <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Climate &amp; Grow-Bed Thresholds
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Soil moisture below low % turns Irrigation ON in Automatic mode; air or humidity above high turns Ventilation ON.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="Air low (°C)">
            <NumberInput value={airTempLow} onChange={setAirTempLow} step="0.5" />
          </Field>
          <Field label="Air high (°C)">
            <NumberInput value={airTempHigh} onChange={setAirTempHigh} step="0.5" />
          </Field>
          <Field label="Humidity high (%)">
            <NumberInput value={humidityHigh} onChange={setHumidityHigh} step="1" />
          </Field>
          <Field label="Soil moisture low (%)">
            <NumberInput value={moistureLow} onChange={setMoistureLow} step="1" />
          </Field>
        </div>
      </section>

      {/* Tank Water & Light Schedule */}
      <section className="space-y-3 rounded-3xl bg-card p-4 ring-1 ring-border">
        <div>
          <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Ranchu Water Loop &amp; Light Schedule
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Controls Water Heater setpoint (14–34 °C), daily Grow Light hours, and water quality alert thresholds.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Field label="Heater target (°C)">
            <NumberInput value={waterTempTarget} onChange={setWaterTempTarget} step="0.5" />
          </Field>
          <Field label="Lights ON hour">
            <select
              value={lightOnHour}
              onChange={(e) => setLightOnHour(Number(e.target.value))}
              className="w-full rounded-xl bg-background px-3 py-2 text-sm ring-1 ring-border outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {HOURS.map((h) => (
                <option key={h} value={h}>
                  {padHour(h)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Lights OFF hour">
            <select
              value={lightOffHour}
              onChange={(e) => setLightOffHour(Number(e.target.value))}
              className="w-full rounded-xl bg-background px-3 py-2 text-sm ring-1 ring-border outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {HOURS.map((h) => (
                <option key={h} value={h}>
                  {padHour(h)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Water pH low">
            <NumberInput value={phLow} onChange={setPhLow} step="0.1" />
          </Field>
          <Field label="Water pH high">
            <NumberInput value={phHigh} onChange={setPhHigh} step="0.1" />
          </Field>
          <Field label="Oxygen low (mg/L)">
            <NumberInput value={oxygenLow} onChange={setOxygenLow} step="0.1" />
          </Field>
          <Field label="Ammonia high (mg/L)">
            <NumberInput value={ammoniaHigh} onChange={setAmmoniaHigh} step="0.05" />
          </Field>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-card px-4 py-3 ring-1 ring-border">
        <p className="text-xs text-muted-foreground">
          {history.length} readings ({spanDays}d) · Database: <strong>{source === "supabase" ? "Supabase" : "Sample"}</strong>
        </p>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save settings"}
        </Button>
      </div>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="block text-xs text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

function NumberInput({
  value,
  onChange,
  step,
}: {
  value: string;
  onChange: (next: string) => void;
  step: string;
}) {
  return (
    <input
      type="number"
      step={step}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-xl bg-background px-3 py-2 text-sm tabular-nums ring-1 ring-border outline-none focus-visible:ring-2 focus-visible:ring-ring"
    />
  );
}
