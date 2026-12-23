import "server-only";
import { accountFor, passwordMatches } from "./accounts";
import { assemble } from "./assemble";
import { evaluateAutomation, findAutomationUpdates } from "./automation";
import {
  addMemoryFeeding,
  loadMemory,
  removeLatestMemoryFeeding,
  setMemoryDevice,
  setMemorySettings,
} from "./memory";
import {
  DataError,
  deleteLatestSupabaseFeeding,
  fetchAccount,
  fetchSupabase,
  insertSupabaseFeeding,
  isSupabaseConfigured,
  updateSupabaseDevice,
  updateSupabaseSettings,
} from "./supabase";
import type { ControlPatch, Greenhouse, GreenhouseRows, SettingsPatch } from "./types";
import { validateFeedingInput, validateSettingsPatch } from "./validation";

export { DataError, validateFeedingInput, validateSettingsPatch };

export type SignedIn = { email: string; name: string; greenhouseId: number };

const AUTOMATED_DEVICE_IDS = new Set(["irrigation", "ventilation", "lights", "heater"]);

export async function authenticate(email: string, password: string): Promise<SignedIn | null> {
  if (isSupabaseConfigured()) {
    const account = await fetchAccount(email);
    if (!account || !(await passwordMatches(password, account.passwordHash))) return null;
    return { email: account.email, name: account.name, greenhouseId: account.greenhouseId };
  }
  const account = await accountFor(email, password);
  if (!account) return null;
  return { email: account.email, name: account.name, greenhouseId: account.greenhouseId };
}

async function applyAutomationIfEnabled(greenhouseId: number, rows: GreenhouseRows, now = new Date()): Promise<GreenhouseRows> {
  if (!rows.settings.autoMode) return rows;
  const current = rows.history[rows.history.length - 1];
  if (!current) return rows;

  const rules = evaluateAutomation(current, rows.settings, now);
  const updates = findAutomationUpdates(rows.devices, rules);
  if (updates.length === 0) return rows;

  if (!isSupabaseConfigured()) {
    for (const u of updates) setMemoryDevice(greenhouseId, u.id, u.on);
    return loadMemory(greenhouseId);
  }

  await Promise.all(updates.map((u) => updateSupabaseDevice(greenhouseId, u.id, u.on)));
  const updatedDevices = rows.devices.map((d) => {
    const hit = updates.find((u) => u.id === d.id);
    return hit ? { ...d, on: hit.on } : d;
  });
  return { ...rows, devices: updatedDevices };
}

/** Loads greenhouse rows and enforces M4 automatic rules when autoMode is enabled. */
export async function loadGreenhouse(greenhouseId: number): Promise<Greenhouse> {
  const now = new Date();
  if (!isSupabaseConfigured()) {
    const rows = await applyAutomationIfEnabled(greenhouseId, loadMemory(greenhouseId), now);
    return assemble(rows, "seed", now);
  }
  const fetched = await fetchSupabase(greenhouseId);
  const synced = await applyAutomationIfEnabled(greenhouseId, fetched, now);
  return assemble(synced, "supabase", now);
}

export async function setDevice(greenhouseId: number, deviceId: string, on: boolean): Promise<Greenhouse> {
  const currentRows = isSupabaseConfigured() ? await fetchSupabase(greenhouseId) : loadMemory(greenhouseId);
  if (currentRows.settings.autoMode && AUTOMATED_DEVICE_IDS.has(deviceId)) {
    throw new DataError("Switch to Manual mode first to override automated devices.");
  }

  if (!isSupabaseConfigured()) {
    setMemoryDevice(greenhouseId, deviceId, on);
    return assemble(loadMemory(greenhouseId), "seed");
  }
  await updateSupabaseDevice(greenhouseId, deviceId, on);
  return assemble(await fetchSupabase(greenhouseId), "supabase");
}

export async function setSettings(greenhouseId: number, raw: SettingsPatch): Promise<Greenhouse> {
  const now = new Date();
  const existing = isSupabaseConfigured() ? await fetchSupabase(greenhouseId) : loadMemory(greenhouseId);
  let patch: SettingsPatch;
  try {
    patch = validateSettingsPatch(raw, existing.settings);
  } catch (caught) {
    throw new DataError(caught instanceof Error ? caught.message : "Invalid settings.");
  }

  if (!isSupabaseConfigured()) {
    setMemorySettings(greenhouseId, patch);
    const synced = await applyAutomationIfEnabled(greenhouseId, loadMemory(greenhouseId), now);
    return assemble(synced, "seed", now);
  }

  await updateSupabaseSettings(greenhouseId, patch);
  const refreshed = await fetchSupabase(greenhouseId);
  const synced = await applyAutomationIfEnabled(greenhouseId, refreshed, now);
  return assemble(synced, "supabase", now);
}

export async function setControls(greenhouseId: number, raw: ControlPatch): Promise<Greenhouse> {
  return setSettings(greenhouseId, raw);
}

/** Logs a validated fish feeding meal (Week 6 Care extra feature). */
export async function addFeeding(
  greenhouseId: number,
  raw: { grams?: unknown; note?: unknown },
): Promise<Greenhouse> {
  let clean: { grams: number; note: string };
  try {
    clean = validateFeedingInput(raw);
  } catch (caught) {
    throw new DataError(caught instanceof Error ? caught.message : "Invalid feeding input.");
  }

  if (!isSupabaseConfigured()) {
    addMemoryFeeding(greenhouseId, clean.grams, clean.note);
    return loadGreenhouse(greenhouseId);
  }

  await insertSupabaseFeeding(greenhouseId, clean.grams, clean.note);
  return loadGreenhouse(greenhouseId);
}

/** Removes the most recent feeding row so demos or mistakes can be undone cleanly. */
export async function undoLatestFeeding(greenhouseId: number): Promise<Greenhouse> {
  if (!isSupabaseConfigured()) {
    removeLatestMemoryFeeding(greenhouseId);
    return loadGreenhouse(greenhouseId);
  }

  await deleteLatestSupabaseFeeding(greenhouseId);
  return loadGreenhouse(greenhouseId);
}
