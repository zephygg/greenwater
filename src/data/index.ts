import "server-only";
import { accountFor, passwordMatches } from "./accounts";
import { assemble } from "./assemble";
import { DataError, fetchAccount, fetchSupabase, isSupabaseConfigured, updateSupabaseDevice } from "./supabase";
import { loadMemory, setMemoryDevice } from "./memory";
import type { Greenhouse } from "./types";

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
