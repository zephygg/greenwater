import "server-only";
import { DataError } from "./errors";
import { buildSeed } from "./seed";
import type { ControlPatch, GreenhouseRows } from "./types";

const globalStore = globalThis as typeof globalThis & { __aquaStore?: Map<number, GreenhouseRows> };

function store() {
  if (!globalStore.__aquaStore) {
    const now = new Date();
    globalStore.__aquaStore = new Map([
      [1, buildSeed(now, 1)],
      [2, buildSeed(now, 2)],
    ]);
  }
  return globalStore.__aquaStore;
}

export function loadMemory(greenhouseId: number): GreenhouseRows {
  const rows = store().get(greenhouseId);
  if (!rows) throw new DataError("That greenhouse is not in the sample.");
  return rows;
}

export function setMemoryDevice(greenhouseId: number, deviceId: string, on: boolean) {
  const rows = store().get(greenhouseId);
  const device = rows?.devices.find((item) => item.id === deviceId);
  if (!device) throw new DataError("That device is not in this greenhouse.");
  device.on = on;
}

export function setMemoryControls(greenhouseId: number, patch: ControlPatch) {
  const rows = store().get(greenhouseId);
  if (!rows) throw new DataError("That greenhouse is not in the sample.");
  if (patch.waterTempTarget !== undefined) rows.settings.waterTempTarget = patch.waterTempTarget;
  if (patch.lightOnHour !== undefined) rows.settings.lightOnHour = patch.lightOnHour;
  if (patch.lightOffHour !== undefined) rows.settings.lightOffHour = patch.lightOffHour;
}
