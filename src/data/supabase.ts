import "server-only";
import { createClient } from "@supabase/supabase-js";
import { ACCOUNTS } from "./accounts";
import { DataError } from "./errors";
import { buildSeed } from "./seed";
import type { ControlPatch, Device, Feeding, GreenhouseRows, Reading, Settings, SettingsPatch, Units } from "./types";

export { DataError };

const fallbackAutoModes = new Map<number, boolean>();

type SettingsRow = {
  greenhouse_name: string;
  locale: string;
  units: string;
  auto_mode?: boolean | null;
  air_temp_low: number;
  air_temp_high: number;
  humidity_high: number;
  moisture_low: number;
  water_temp_target: number;
  ph_low?: number | null;
  ph_high?: number | null;
  oxygen_low?: number | null;
  ammonia_high?: number | null;
  light_on_hour?: number | null;
  light_off_hour?: number | null;
};

type DeviceRow = { id: string; name: string; is_on: boolean; position: number };

type ReadingRow = {
  recorded_at: string;
  air_temp: number;
  humidity: number;
  moisture: number;
  light: number;
  water_temp?: number | null;
  water_ph?: number | null;
  dissolved_oxygen?: number | null;
  ammonia?: number | null;
};

type FeedingRow = { id?: number; fed_at: string; grams: number; note: string };

function supabaseUrl() {
  return process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";
}

function supabaseKey() {
  return (
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    ""
  );
}

export function isSupabaseConfigured() {
  return Boolean(supabaseUrl() && supabaseKey());
}

function client() {
  const url = supabaseUrl();
  const key = supabaseKey();
  if (!url) throw new DataError("Missing SUPABASE_URL.");
  if (!key) throw new DataError("Missing SUPABASE_ANON_KEY.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function isMissingSchemaObject(message: string) {
  return (
    message.includes("Could not find the table") ||
    message.includes("Could not find the") ||
    message.includes("does not exist") ||
    message.includes("schema cache")
  );
}

export async function fetchAccount(email: string) {
  const normalized = email.trim().toLowerCase();
  const { data, error } = await client()
    .from("users")
    .select("email,name,password_hash,greenhouse_id")
    .eq("email", normalized)
    .maybeSingle();

  if (error) {
    if (isMissingSchemaObject(error.message)) {
      const fallback = ACCOUNTS.find((account) => account.email === normalized);
      return fallback
        ? {
            email: fallback.email,
            name: fallback.name,
            passwordHash: fallback.passwordHash,
            greenhouseId: fallback.greenhouseId,
          }
        : null;
    }
    throw new DataError(`Supabase refused the login read (${error.message}). Run supabase/schema.sql again.`);
  }
  if (!data) return null;
  const row = data as { email: string; name: string; password_hash: string; greenhouse_id: number };
  return {
    email: row.email,
    name: row.name,
    passwordHash: row.password_hash,
    greenhouseId: Number(row.greenhouse_id),
  };
}

export async function updateSupabaseDevice(greenhouseId: number, deviceId: string, on: boolean) {
  const supabase = client();
  let { error } = await supabase
    .from("devices")
    .update({ is_on: on })
    .eq("greenhouse_id", greenhouseId)
    .eq("id", deviceId);

  if (error && isMissingSchemaObject(error.message) && greenhouseId === 1) {
    const retry = await supabase.from("devices").update({ is_on: on }).eq("id", deviceId);
    error = retry.error;
  }

  if (error) {
    throw new DataError(
      `Supabase refused the device update (${error.message}). Run supabase/schema.sql again so devices can be updated.`,
    );
  }
}

export async function updateSupabaseSettings(greenhouseId: number, patch: SettingsPatch) {
  const supabase = client();
  const payload: Record<string, string | number | boolean> = {};
  if (patch.greenhouseName !== undefined) payload.greenhouse_name = patch.greenhouseName;
  if (patch.locale !== undefined) payload.locale = patch.locale;
  if (patch.units !== undefined) payload.units = patch.units;
  if (patch.autoMode !== undefined) {
    payload.auto_mode = patch.autoMode;
    fallbackAutoModes.set(greenhouseId, patch.autoMode);
  }
  if (patch.airTempLow !== undefined) payload.air_temp_low = patch.airTempLow;
  if (patch.airTempHigh !== undefined) payload.air_temp_high = patch.airTempHigh;
  if (patch.humidityHigh !== undefined) payload.humidity_high = patch.humidityHigh;
  if (patch.moistureLow !== undefined) payload.moisture_low = patch.moistureLow;
  if (patch.waterTempTarget !== undefined) payload.water_temp_target = patch.waterTempTarget;
  if (patch.phLow !== undefined) payload.ph_low = patch.phLow;
  if (patch.phHigh !== undefined) payload.ph_high = patch.phHigh;
  if (patch.oxygenLow !== undefined) payload.oxygen_low = patch.oxygenLow;
  if (patch.ammoniaHigh !== undefined) payload.ammonia_high = patch.ammoniaHigh;
  if (patch.lightOnHour !== undefined) payload.light_on_hour = patch.lightOnHour;
  if (patch.lightOffHour !== undefined) payload.light_off_hour = patch.lightOffHour;

  if (Object.keys(payload).length === 0) return;

  let { data, error } = await supabase.from("settings").update(payload).eq("id", greenhouseId).select("id");

  if (error && "auto_mode" in payload && isMissingSchemaObject(error.message)) {
    const withoutAuto = { ...payload };
    delete withoutAuto.auto_mode;
    if (Object.keys(withoutAuto).length === 0) return;
    const retry = await supabase.from("settings").update(withoutAuto).eq("id", greenhouseId).select("id");
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    throw new DataError(
      `Supabase refused the settings update (${error.message}). Run the updated supabase/schema.sql in the SQL Editor.`,
    );
  }
  if (!data || data.length === 0) {
    throw new DataError(
      "Supabase blocked updating settings (missing UPDATE policy). Re-run supabase/schema.sql in the SQL Editor.",
    );
  }
}

export async function updateSupabaseControls(greenhouseId: number, patch: ControlPatch) {
  await updateSupabaseSettings(greenhouseId, patch);
}

export async function insertSupabaseFeeding(greenhouseId: number, grams: number, note: string) {
  const supabase = client();
  const { data, error } = await supabase
    .from("feedings")
    .insert({
      greenhouse_id: greenhouseId,
      fed_at: new Date().toISOString(),
      grams,
      note,
    })
    .select("id");

  if (error) {
    throw new DataError(
      `Supabase refused the feeding insert (${error.message}). Re-run supabase/schema.sql so feedings has INSERT permissions.`,
    );
  }
  if (!data || data.length === 0) {
    throw new DataError(
      "Supabase blocked inserting feedings (missing INSERT policy). Re-run supabase/schema.sql in the SQL Editor.",
    );
  }
}

export async function deleteLatestSupabaseFeeding(greenhouseId: number) {
  const supabase = client();
  const { data: latest, error: selectError } = await supabase
    .from("feedings")
    .select("id")
    .eq("greenhouse_id", greenhouseId)
    .order("fed_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (selectError) {
    throw new DataError(
      `Supabase refused reading the latest feeding (${selectError.message}). Re-run supabase/schema.sql in the SQL Editor.`,
    );
  }
  if (!latest) {
    throw new DataError("No feedings left to undo.");
  }

  const { data: deleted, error: deleteError } = await supabase
    .from("feedings")
    .delete()
    .eq("id", (latest as { id: number }).id)
    .select("id");

  if (deleteError) {
    throw new DataError(
      `Supabase refused deleting the feeding (${deleteError.message}). Re-run supabase/schema.sql so feedings has DELETE permissions.`,
    );
  }
  if (!deleted || deleted.length === 0) {
    throw new DataError(
      "Supabase blocked deleting feedings (missing DELETE policy). Re-run supabase/schema.sql in the SQL Editor.",
    );
  }
}

export async function fetchSupabase(greenhouseId: number): Promise<GreenhouseRows> {
  const supabase = client();

  let [settingsRes, devicesRes, readingsRes, feedingsRes] = await Promise.all([
    supabase.from("settings").select("*").eq("id", greenhouseId).maybeSingle(),
    supabase.from("devices").select("*").eq("greenhouse_id", greenhouseId).order("position"),
    supabase.from("readings").select("*").eq("greenhouse_id", greenhouseId).order("recorded_at", { ascending: true }),
    supabase.from("feedings").select("*").eq("greenhouse_id", greenhouseId).order("fed_at", { ascending: true }),
  ]);

  const legacyColumnMissing = [devicesRes, readingsRes, feedingsRes].some(
    (res) => res.error && isMissingSchemaObject(res.error.message),
  );

  if (legacyColumnMissing) {
    if (greenhouseId !== 1) {
      return buildSeed(new Date(), greenhouseId);
    }
    [settingsRes, devicesRes, readingsRes, feedingsRes] = await Promise.all([
      supabase.from("settings").select("*").eq("id", 1).maybeSingle(),
      supabase.from("devices").select("*").order("position"),
      supabase.from("readings").select("*").order("recorded_at", { ascending: true }),
      supabase.from("feedings").select("*").order("fed_at", { ascending: true }),
    ]);
  }

  for (const result of [settingsRes, devicesRes, readingsRes, feedingsRes]) {
    if (result.error) {
      throw new DataError(
        `Supabase refused the read (${result.error.message}). Check the URL, the anon key, and that supabase/schema.sql has been run.`,
      );
    }
  }

  const settingsRow = settingsRes.data as SettingsRow | null;
  if (!settingsRow) {
    throw new DataError("The settings table has no row for this greenhouse. Run supabase/schema.sql in the Supabase SQL editor.");
  }

  const waterTempTarget = Number(settingsRow.water_temp_target);
  const rawUnits: Units = settingsRow.units === "imperial" ? "imperial" : "metric";
  const autoMode =
    settingsRow.auto_mode !== undefined && settingsRow.auto_mode !== null
      ? Boolean(settingsRow.auto_mode)
      : (fallbackAutoModes.get(greenhouseId) ?? false);

  const settings: Settings = {
    greenhouseName: settingsRow.greenhouse_name,
    locale: settingsRow.locale,
    units: rawUnits,
    autoMode,
    airTempLow: Number(settingsRow.air_temp_low),
    airTempHigh: Number(settingsRow.air_temp_high),
    humidityHigh: Number(settingsRow.humidity_high),
    moistureLow: Number(settingsRow.moisture_low),
    waterTempTarget,
    phLow: Number(settingsRow.ph_low ?? 6.5),
    phHigh: Number(settingsRow.ph_high ?? 7.6),
    oxygenLow: Number(settingsRow.oxygen_low ?? 5.5),
    ammoniaHigh: Number(settingsRow.ammonia_high ?? 0.25),
    lightOnHour: Number(settingsRow.light_on_hour ?? 7),
    lightOffHour: Number(settingsRow.light_off_hour ?? 19),
  };

  const devices: Device[] = ((devicesRes.data ?? []) as DeviceRow[]).map((row) => ({
    id: row.id,
    name: row.name,
    on: row.is_on,
  }));

  const history: Reading[] = ((readingsRes.data ?? []) as ReadingRow[]).map((row, index) => {
    const airTemp = Number(row.air_temp);
    const wave = Math.sin((index / 4) * Math.PI * 2);
    const fallbackWaterTemp =
      airTemp >= 40 ? Number((waterTempTarget + 3.4).toFixed(1)) : Number((waterTempTarget + wave * 0.5).toFixed(1));
    const fallbackOxygen = airTemp >= 40 ? 5.1 : Number((7.3 - wave * 0.25).toFixed(1));
    return {
      recordedAt: row.recorded_at,
      airTemp,
      humidity: Number(row.humidity),
      moisture: Number(row.moisture),
      light: Number(row.light),
      waterTemp: row.water_temp != null ? Number(row.water_temp) : fallbackWaterTemp,
      waterPh: row.water_ph != null ? Number(row.water_ph) : Number((7.05 + wave * 0.12).toFixed(2)),
      dissolvedOxygen: row.dissolved_oxygen != null ? Number(row.dissolved_oxygen) : fallbackOxygen,
      ammonia: row.ammonia != null ? Number(row.ammonia) : 0.04,
    };
  });

  if (history.length === 0) {
    throw new DataError("The readings table is empty. Run supabase/schema.sql in the Supabase SQL editor.");
  }

  const feedings: Feeding[] = ((feedingsRes.data ?? []) as FeedingRow[]).map((row) => ({
    ...(row.id != null ? { id: Number(row.id) } : {}),
    fedAt: row.fed_at,
    grams: Number(row.grams),
    note: row.note,
  }));

  return { settings, devices, history, feedings };
}
