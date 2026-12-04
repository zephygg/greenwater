"use client";

import { useState } from "react";
import { Droplets, Fan, SunMedium, Thermometer, Wheat, type LucideIcon } from "lucide-react";
import { useGreenhouse } from "./provider";

const ICONS: Record<string, LucideIcon> = {
  irrigation: Droplets,
  ventilation: Fan,
  lights: SunMedium,
  heater: Thermometer,
  feeder: Wheat,
};

export function DevicesScreen() {
  const { data, toggleDevice } = useGreenhouse();
  const [pending, setPending] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  if (!data) return null;

  const activeCount = data.devices.filter((device) => device.on).length;

  async function onToggle(id: string, on: boolean) {
    setPending(id);
    setProblem(null);
    try {
      await toggleDevice(id, !on);
      setSaved(id);
      window.setTimeout(() => setSaved((current) => (current === id ? null : current)), 2000);
    } catch (caught) {
      setProblem(caught instanceof Error ? caught.message : "The device did not change.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Press a row to switch it. Writes directly to the greenhouse devices table.
        </p>
        <span className="rounded-full bg-card px-3 py-1 text-xs font-medium ring-1 ring-border tabular-nums">
          {activeCount} of {data.devices.length} on
        </span>
      </div>
      {problem && <p className="rounded-2xl bg-[#3a2a14] px-3 py-2 text-sm text-amber">{problem}</p>}
      {data.devices.length === 0 && (
        <p className="rounded-3xl bg-card p-4 text-sm ring-1 ring-border">No devices are stored yet.</p>
      )}
      <ul className="space-y-2">
        {data.devices.map((device) => {
          const Icon = ICONS[device.id] ?? Fan;
          return (
            <li key={device.id}>
              <button
                type="button"
                disabled={pending === device.id}
                onClick={() => void onToggle(device.id, device.on)}
                className={`flex w-full items-center gap-3 rounded-3xl bg-card px-4 py-3 text-left ring-1 transition disabled:opacity-60 ${device.on ? "ring-primary/50" : "ring-border"}`}
              >
                <span
                  className={`grid size-10 place-items-center rounded-2xl ${device.on ? "bg-primary/20 text-primary" : "bg-accent text-muted-foreground"}`}
                >
                  <Icon className="size-4" />
                </span>
                <span className="font-medium">{device.name}</span>
                <span className="ml-auto flex items-center gap-2">
                  {saved === device.id && <span className="text-xs text-leaf">Saved</span>}
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${device.on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                  >
                    {pending === device.id ? "…" : device.on ? "On" : "Off"}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {data.source === "supabase"
          ? "The pill matches is_on in Supabase. A change in the table editor shows up here within seconds."
          : "This copy stores the switch in the running app. Connect Supabase to write the table the console shows."}
      </p>
    </div>
  );
}
