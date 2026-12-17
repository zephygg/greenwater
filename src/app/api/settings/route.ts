import { DataError, setSettings } from "@/data";
import { corsJson, corsOptions, readSession } from "@/data/session";
import type { SettingsPatch } from "@/data/types";

export const dynamic = "force-dynamic";

export function OPTIONS() {
  return corsOptions();
}

function isValidationMessage(msg: string) {
  return /must|cannot|choose|strictly/i.test(msg);
}

export async function PATCH(request: Request) {
  const session = readSession(request);
  if (!session) return corsJson({ error: "Sign in first." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as SettingsPatch | null;
  if (!body || typeof body !== "object" || Object.keys(body).length === 0) {
    return corsJson({ error: "Provide at least one setting to save." }, { status: 400 });
  }
  try {
    return corsJson(await setSettings(session.greenhouseId, body));
  } catch (error) {
    const message = error instanceof DataError ? error.message : "The database did not answer.";
    const status = error instanceof DataError && isValidationMessage(error.message) ? 400 : 500;
    return corsJson({ error: message }, { status });
  }
}
