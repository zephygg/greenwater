import { DataError, loadGreenhouse } from "@/data";
import { corsJson, corsOptions, readSession } from "@/data/session";

export const dynamic = "force-dynamic";

export function OPTIONS() {
  return corsOptions();
}

export async function GET(request: Request) {
  const session = readSession(request);
  if (!session) return corsJson({ error: "Sign in first." }, { status: 401 });
  try {
    return corsJson(await loadGreenhouse(session.greenhouseId));
  } catch (error) {
    const message = error instanceof DataError ? error.message : "The database did not answer.";
    return corsJson({ error: message }, { status: 500 });
  }
}
