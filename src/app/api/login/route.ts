import { authenticate, DataError } from "@/data";
import { corsJson, corsOptions, sessionCookie, signSession } from "@/data/session";

export const dynamic = "force-dynamic";

export function OPTIONS() {
  return corsOptions();
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: string; password?: string } | null;
  const email = body?.email?.trim() ?? "";
  const password = body?.password ?? "";
  if (!email || !password) {
    return corsJson({ error: "Enter the email and the password." }, { status: 400 });
  }
  try {
    const account = await authenticate(email, password);
    if (!account) {
      return corsJson({ error: "That email or password is wrong." }, { status: 401 });
    }
    const token = signSession(account);
    const response = corsJson({ name: account.name, greenhouseId: account.greenhouseId, token });
    const cookie = sessionCookie(token);
    response.cookies.set(cookie.name, cookie.value, cookie.options);
    return response;
  } catch (error) {
    const message = error instanceof DataError ? error.message : "The database did not answer.";
    return corsJson({ error: message }, { status: 500 });
  }
}
