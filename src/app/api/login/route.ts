import { NextResponse } from "next/server";
import { authenticate, DataError } from "@/data";
import { sessionCookie, signSession } from "@/data/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: string; password?: string } | null;
  const email = body?.email?.trim() ?? "";
  const password = body?.password ?? "";
  if (!email || !password) {
    return NextResponse.json({ error: "Enter the email and the password." }, { status: 400 });
  }
  try {
    const account = await authenticate(email, password);
    if (!account) {
      return NextResponse.json({ error: "That email or password is wrong." }, { status: 401 });
    }
    const response = NextResponse.json({ name: account.name, greenhouseId: account.greenhouseId });
    const cookie = sessionCookie(signSession(account));
    response.cookies.set(cookie.name, cookie.value, cookie.options);
    return response;
  } catch (error) {
    const message = error instanceof DataError ? error.message : "The database did not answer.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
