import { DataError, setControls, setDevice } from "@/data";
import { corsJson, corsOptions, readSession } from "@/data/session";
import type { ControlPatch } from "@/data/types";

export const dynamic = "force-dynamic";

export function OPTIONS() {
  return corsOptions();
}

export async function POST(request: Request) {
  const session = readSession(request);
  if (!session) return corsJson({ error: "Sign in first." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { id?: string; on?: boolean } | null;
  if (!body?.id || typeof body.on !== "boolean") {
    return corsJson({ error: "Say which device and whether it is on." }, { status: 400 });
  }
  try {
    return corsJson(await setDevice(session.greenhouseId, body.id, body.on));
  } catch (error) {
    const message = error instanceof DataError ? error.message : "The database did not answer.";
    return corsJson({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const session = readSession(request);
  if (!session) return corsJson({ error: "Sign in first." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as ControlPatch | null;
  if (
    !body ||
    (body.waterTempTarget === undefined && body.lightOnHour === undefined && body.lightOffHour === undefined)
  ) {
    return corsJson({ error: "Provide a heater target or light schedule to save." }, { status: 400 });
  }
  try {
    return corsJson(await setControls(session.greenhouseId, body));
  } catch (error) {
    const status = error instanceof DataError && error.message.includes("must") ? 400 : 500;
    const message = error instanceof DataError ? error.message : "The database did not answer.";
    return corsJson({ error: message }, { status });
  }
}
