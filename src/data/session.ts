import "server-only";
import { createHmac, timingSafeEqual } from "crypto";

export const SESSION_COOKIE = "aquahydro";

export type Session = {
  email: string;
  name: string;
  greenhouseId: number;
  exp: number;
};

function secret() {
  return process.env.SESSION_SECRET || "aquahydro-dev-session";
}

export function signSession(session: Omit<Session, "exp">) {
  const body = Buffer.from(JSON.stringify({ ...session, exp: Date.now() + 14 * 24 * 60 * 60 * 1000 })).toString(
    "base64url",
  );
  const sig = createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function readSession(request: Request): Session | null {
  const header = request.headers.get("cookie") ?? "";
  const pair = header
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  if (!pair) return null;
  return verifyToken(decodeURIComponent(pair.slice(SESSION_COOKIE.length + 1)));
}

function verifyToken(token: string): Session | null {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", secret()).update(body).digest("base64url");
  const left = Buffer.from(sig);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  try {
    const session = JSON.parse(Buffer.from(body, "base64url").toString()) as Session;
    if (!session.email || !session.greenhouseId || session.exp < Date.now()) return null;
    return session;
  } catch {
    return null;
  }
}

export function sessionCookie(token: string) {
  return {
    name: SESSION_COOKIE,
    value: token,
    options: {
      httpOnly: true,
      sameSite: "lax" as const,
      path: "/",
      maxAge: 14 * 24 * 60 * 60,
    },
  };
}
