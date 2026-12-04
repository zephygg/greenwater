"use client";

import { useEffect, useState } from "react";
import { Clock, Droplets, Fan, Minus, Plus, SunMedium, Thermometer, Wheat, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ZONE } from "@/lib/zone";
import { useGreenhouse } from "./provider";

const ICONS: Record<string, LucideIcon> = {
  irrigation: Droplets,
  ventilation: Fan,
  lights: SunMedium,
  heater: Thermometer,
  feeder: Wheat,
};

const HOURS = Array.from({ length: 24 }, (_, h) => h);

function padHour(hour: number) {
  return `${String(hour).padStart(2, "0")}:00`;
}

function photoperiodHours(onHour: number, offHour: number) {
  if (onHour === offHour) return 0;
  return offHour > onHour ? offHour - onHour : 24 - onHour + offHour;
}

function isHourInSchedule(hour: number, onHour: number, offHour: number) {
  if (onHour === offHour) return false;
  return offHour > onHour ? hour >= onHour && hour < offHour : hour >= onHour || hour < offHour;
}

function currentZoneHour() {
  return Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: ZONE,
      hour: "numeric",
      hourCycle: "h23",
    }).format(new Date()),
  );
}

export function DevicesScreen() {
  const { data, toggleDevice, updateControls } = useGreenhouse();
  const [pending, setPending] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const [targetDraft, setTargetDraft] = useState<number>(24);
  const [onHourDraft, setOnHourDraft] = useState<number>(7);
  const [offHourDraft, setOffHourDraft] = useState<number>(19);

  const storedTarget = data?.settings.waterTempTarget;
  const storedOnHour = data?.settings.lightOnHour;
  const storedOffHour = data?.settings.lightOffHour;

  useEffect(() => {
    if (storedTarget !== undefined) setTargetDraft(storedTarget);
  }, [storedTarget]);

  useEffect(() => {
    if (storedOnHour !== undefined) setOnHourDraft(storedOnHour);
    if (storedOffHour !== undefined) setOffHourDraft(storedOffHour);
  }, [storedOnHour, storedOffHour]);

  if (!data) return null;

  const { settings, current } = data;
  const activeCount = data.devices.filter((device) => device.on).length;
  const duration = photoperiodHours(onHourDraft, offHourDraft);
  const inLightWindow = isHourInSchedule(currentZoneHour(), settings.lightOnHour, settings.lightOffHour);
  const heaterDirty = Math.abs(targetDraft - settings.waterTempTarget) >= 0.01;
  const scheduleDirty = onHourDraft !== settings.lightOnHour || offHourDraft !== settings.lightOffHour;

  function markSaved(key: string) {
    setSaved(key);
    window.setTimeout(() => setSaved((prev) => (prev === key ? null : prev)), 2200);
  }

  async function onToggle(id: string, on: boolean) {
    setPending(id);
    setProblem(null);
    try {
      await toggleDevice(id, !on);
      markSaved(id);
    } catch (caught) {
      setProblem(caught instanceof Error ? caught.message : "The device did not change.");
    } finally {
      setPending(null);
    }
  }

  async function saveHeaterTarget() {
    setPending("heater-target");
    setProblem(null);
    try {
      await updateControls({ waterTempTarget: targetDraft });
      markSaved("heater-target");
    } catch (caught) {
      setProblem(caught instanceof Error ? caught.message : "Heater target did not save.");
    } finally {
      setPending(null);
    }
  }

  async function saveLightSchedule(nextOn = onHourDraft, nextOff = offHourDraft) {
    if (nextOn === nextOff) {
      setProblem("Light start and stop hours must be different.");
      return;
    }
    setPending("light-schedule");
    setProblem(null);
    try {
      setOnHourDraft(nextOn);
      setOffHourDraft(nextOff);
      await updateControls({ lightOnHour: nextOn, lightOffHour: nextOff });
      markSaved("light-schedule");
    } catch (caught) {
      setProblem(caught instanceof Error ? caught.message : "Light schedule did not save.");
    } finally {
      setPending(null);
    }
  }

  function stepTarget(delta: number) {
    setTargetDraft((prev) => Math.min(32, Math.max(16, Math.round((prev + delta) * 2) / 2)));
  }

  const tankDiff = current.waterTemp - settings.waterTempTarget;
  const heaterDevice = data.devices.find((d) => d.id === "heater");
  const heaterStatus =
    Math.abs(tankDiff) <= 0.4
      ? "Tank at target"
      : tankDiff < 0
        ? heaterDevice?.on
          ? `Warming (${tankDiff.toFixed(1)} °C)`
          : `Below target (${tankDiff.toFixed(1)} °C)`
        : `Above target (+${tankDiff.toFixed(1)} °C)`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Toggle switches, set the water heater thermostat, and schedule grow lights.
        </p>
        <span className="rounded-full bg-card px-3 py-1 text-xs font-medium ring-1 ring-border tabular-nums">
          {activeCount} of {data.devices.length} on
        </span>
      </div>
      {problem && <p className="rounded-2xl bg-[#3a2a14] px-3 py-2 text-sm text-amber">{problem}</p>}
      {data.devices.length === 0 && (
        <p className="rounded-3xl bg-card p-4 text-sm ring-1 ring-border">No devices are stored yet.</p>
      )}
      <ul className="space-y-2.5">
        {data.devices.map((device) => {
          const Icon = ICONS[device.id] ?? Fan;
          const isHeater = device.id === "heater";
          const isLights = device.id === "lights";
          const subtitle = isHeater
            ? `Target ${settings.waterTempTarget.toFixed(1)} °C · Tank ${current.waterTemp.toFixed(1)} °C`
            : isLights
              ? `${padHour(settings.lightOnHour)}–${padHour(settings.lightOffHour)} (${photoperiodHours(settings.lightOnHour, settings.lightOffHour)}h/day)`
              : null;

          return (
            <li
              key={device.id}
              className={`rounded-3xl bg-card ring-1 transition ${device.on ? "ring-primary/50" : "ring-border"}`}
            >
              <button
                type="button"
                disabled={pending === device.id}
                onClick={() => void onToggle(device.id, device.on)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left disabled:opacity-60"
              >
                <span
                  className={`grid size-10 shrink-0 place-items-center rounded-2xl ${device.on ? "bg-primary/20 text-primary" : "bg-accent text-muted-foreground"}`}
                >
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block font-medium">{device.name}</span>
                  {subtitle && <span className="block text-xs text-muted-foreground tabular-nums">{subtitle}</span>}
                </span>
                <span className="ml-auto flex shrink-0 items-center gap-2">
                  {saved === device.id && <span className="text-xs text-leaf">Saved</span>}
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${device.on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                  >
                    {pending === device.id ? "…" : device.on ? "On" : "Off"}
                  </span>
                </span>
              </button>

              {isHeater && (
                <div
                  className={`space-y-2.5 border-t border-border px-4 py-3 transition ${device.on ? "" : "opacity-50 grayscale"}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-muted-foreground">Thermostat setpoint</span>
                    <span className="flex items-center gap-2">
                      {saved === "heater-target" && <span className="text-leaf">Saved</span>}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] ring-1 ${
                          !device.on
                            ? "text-muted-foreground ring-border"
                            : tankDiff < -0.4
                              ? "text-amber ring-amber/50"
                              : "text-muted-foreground ring-border"
                        }`}
                      >
                        {device.on ? heaterStatus : "Heater off · switch on to adjust"}
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={!device.on}
                      aria-label="Decrease target temperature"
                      onClick={() => stepTarget(-0.5)}
                      className="grid size-8 shrink-0 place-items-center rounded-xl bg-background ring-1 ring-border hover:bg-accent disabled:pointer-events-none disabled:opacity-60"
                    >
                      <Minus className="size-3.5" />
                    </button>
                    <input
                      type="range"
                      min={16}
                      max={32}
                      step={0.5}
                      disabled={!device.on}
                      value={targetDraft}
                      onChange={(e) => setTargetDraft(Number(e.target.value))}
                      aria-label="Water heater target temperature"
                      className={`h-1.5 flex-1 ${device.on ? "cursor-pointer accent-[#4fb3a9]" : "cursor-not-allowed accent-zinc-500"}`}
                    />
                    <button
                      type="button"
                      disabled={!device.on}
                      aria-label="Increase target temperature"
                      onClick={() => stepTarget(0.5)}
                      className="grid size-8 shrink-0 place-items-center rounded-xl bg-background ring-1 ring-border hover:bg-accent disabled:pointer-events-none disabled:opacity-60"
                    >
                      <Plus className="size-3.5" />
                    </button>
                    <span
                      className={`font-display w-16 text-right text-lg tabular-nums ${device.on ? "" : "text-muted-foreground"}`}
                    >
                      {targetDraft.toFixed(1)} °C
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant={device.on && heaterDirty ? "default" : "outline"}
                      disabled={!device.on || !heaterDirty || pending === "heater-target"}
                      onClick={() => void saveHeaterTarget()}
                    >
                      {pending === "heater-target" ? "…" : "Set"}
                    </Button>
                  </div>
                </div>
              )}

              {isLights && (
                <div
                  className={`space-y-2.5 border-t border-border px-4 py-3 transition ${device.on ? "" : "opacity-50 grayscale"}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <Clock className="size-3.5" /> Photoperiod ({duration}h / day)
                    </span>
                    <span className="flex items-center gap-2">
                      {saved === "light-schedule" && <span className="text-leaf">Saved</span>}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] ring-1 ${
                          device.on && inLightWindow ? "text-leaf ring-leaf/40" : "text-muted-foreground ring-border"
                        }`}
                      >
                        {!device.on
                          ? "Lights off · switch on to adjust"
                          : inLightWindow
                            ? "Scheduled ON now"
                            : "Scheduled OFF now"}
                      </span>
                    </span>
                  </div>

                  <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                    <label className="text-[11px] text-muted-foreground">
                      Turn on
                      <select
                        disabled={!device.on}
                        value={onHourDraft}
                        onChange={(e) => setOnHourDraft(Number(e.target.value))}
                        className="mt-1 block w-full rounded-xl bg-background px-2.5 py-1.5 text-xs text-foreground ring-1 ring-border outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:text-muted-foreground"
                      >
                        {HOURS.map((h) => (
                          <option key={h} value={h}>
                            {padHour(h)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-[11px] text-muted-foreground">
                      Turn off
                      <select
                        disabled={!device.on}
                        value={offHourDraft}
                        onChange={(e) => setOffHourDraft(Number(e.target.value))}
                        className="mt-1 block w-full rounded-xl bg-background px-2.5 py-1.5 text-xs text-foreground ring-1 ring-border outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:text-muted-foreground"
                      >
                        {HOURS.map((h) => (
                          <option key={h} value={h}>
                            {padHour(h)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <Button
                      type="button"
                      size="sm"
                      variant={device.on && scheduleDirty ? "default" : "outline"}
                      disabled={!device.on || !scheduleDirty || pending === "light-schedule"}
                      onClick={() => void saveLightSchedule()}
                    >
                      {pending === "light-schedule" ? "…" : "Save"}
                    </Button>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {(
                      [
                        [7, 19, "12h · 07:00–19:00"],
                        [6, 20, "14h · 06:00–20:00"],
                        [6, 22, "16h · 06:00–22:00"],
                      ] as const
                    ).map(([onH, offH, label]) => {
                      const activePreset = settings.lightOnHour === onH && settings.lightOffHour === offH;
                      return (
                        <button
                          key={label}
                          type="button"
                          disabled={!device.on || pending === "light-schedule"}
                          onClick={() => void saveLightSchedule(onH, offH)}
                          className={`rounded-lg px-2 py-1 text-[11px] ring-1 transition disabled:pointer-events-none ${activePreset && device.on ? "bg-accent text-foreground ring-primary/50" : "bg-background text-muted-foreground ring-border hover:text-foreground"}`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {data.source === "supabase"
          ? "Switches, heater target, and light schedule sync directly with Supabase (devices and settings tables)."
          : "Sample mode: switches, heater target, and light schedule save locally in the running app."}
      </p>
    </div>
  );
}
