import { NextResponse } from "next/server";
import { DataError, loadGreenhouse } from "@/data";
import { readSession } from "@/data/session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = readSession(request);
  if (!session) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  try {
    return NextResponse.json(await loadGreenhouse(session.greenhouseId));
  } catch (error) {
    const message = error instanceof DataError ? error.message : "The database did not answer.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
