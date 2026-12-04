import "server-only";
import { accountFor, passwordMatches } from "./accounts";
import { assemble } from "./assemble";
import {
  DataError,
  fetchAccount,
  fetchSupabase,
  isSupabaseConfigured,
  updateSupabaseControls,
  updateSupabaseDevice,
} from "./supabase";
import { loadMemory, setMemoryControls, setMemoryDevice } from "./memory";
import type { ControlPatch, Greenhouse } from "./types";

export { DataError };

export type SignedIn = { email: string; name: string; greenhouseId: number };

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

/** The only function the screens' API route calls. */
export async function loadGreenhouse(greenhouseId: number): Promise<Greenhouse> {
  if (!isSupabaseConfigured()) {
    return assemble(loadMemory(greenhouseId), "seed");
  }
  return assemble(await fetchSupabase(greenhouseId), "supabase");
}

export async function setDevice(greenhouseId: number, deviceId: string, on: boolean): Promise<Greenhouse> {
  if (!isSupabaseConfigured()) {
    setMemoryDevice(greenhouseId, deviceId, on);
    return assemble(loadMemory(greenhouseId), "seed");
  }
  await updateSupabaseDevice(greenhouseId, deviceId, on);
  return assemble(await fetchSupabase(greenhouseId), "supabase");
}

export function validateControlPatch(patch: ControlPatch): ControlPatch {
  const next: ControlPatch = {};
  if (patch.waterTempTarget !== undefined) {
    const t = Number(patch.waterTempTarget);
    if (!Number.isFinite(t) || t < 14 || t > 34) {
      throw new DataError("Heater target temperature must stay between 14 °C and 34 °C.");
    }
    next.waterTempTarget = Math.round(t * 2) / 2;
  }
  if (patch.lightOnHour !== undefined) {
    const h = Number(patch.lightOnHour);
    if (!Number.isInteger(h) || h < 0 || h > 23) {
      throw new DataError("Light start hour must be a whole hour from 0 to 23.");
    }
    next.lightOnHour = h;
  }
  if (patch.lightOffHour !== undefined) {
    const h = Number(patch.lightOffHour);
    if (!Number.isInteger(h) || h < 0 || h > 23) {
      throw new DataError("Light stop hour must be a whole hour from 0 to 23.");
    }
    next.lightOffHour = h;
  }
  if (
    next.lightOnHour !== undefined &&
    next.lightOffHour !== undefined &&
    next.lightOnHour === next.lightOffHour
  ) {
    throw new DataError("Light on and off hours cannot be the same hour.");
  }
  return next;
}

export async function setControls(greenhouseId: number, raw: ControlPatch): Promise<Greenhouse> {
  const patch = validateControlPatch(raw);
  if (!isSupabaseConfigured()) {
    setMemoryControls(greenhouseId, patch);
    return assemble(loadMemory(greenhouseId), "seed");
  }
  await updateSupabaseControls(greenhouseId, patch);
  return assemble(await fetchSupabase(greenhouseId), "supabase");
}
