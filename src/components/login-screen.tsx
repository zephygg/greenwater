"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Logo } from "./logo";
import { useGreenhouse } from "./provider";

export function LoginScreen() {
  const { status, error: loadError, login } = useGreenhouse();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (status === "ready") router.replace("/monitor");
  }, [status, router]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await login(email, password);
      router.push("/monitor");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "That email or password is wrong.");
    } finally {
      setPending(false);
    }
  }

  function fillDemo(nextEmail: string, nextPassword: string) {
    setEmail(nextEmail);
    setPassword(nextPassword);
    setError(null);
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-between px-6 py-10">
      <div>
        <Logo className="size-16" />
        <p className="mt-8 text-xs tracking-[0.18em] text-muted-foreground uppercase">Aquaponics</p>
        <h1 className="font-display mt-1 text-5xl text-leaf">AquaHydro</h1>
        <p className="mt-4 max-w-sm text-base leading-relaxed">
          One greenhouse each. Marina keeps AquaHydro. Arman keeps North Bed.
        </p>
      </div>
      <form onSubmit={onSubmit} className="rounded-3xl bg-card p-5 ring-1 ring-border">
        <label className="block text-xs text-muted-foreground" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="mt-2 mb-3 w-full rounded-xl bg-background px-3 py-2 text-sm ring-1 ring-border outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <label className="block text-xs text-muted-foreground" htmlFor="password">
          Password
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="mt-2 w-full rounded-xl bg-background px-3 py-2 text-sm ring-1 ring-border outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        {(error || loadError) && <p className="mt-3 text-sm text-amber">{error || loadError}</p>}
        <Button type="submit" className="mt-5 w-full" disabled={pending || status === "loading"}>
          {pending ? "Checking…" : "Sign in"}
        </Button>
        <div className="mt-4 border-t border-border pt-3">
          <p className="text-[11px] text-muted-foreground">Demo accounts (tap to fill):</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fillDemo("marina@aquahydro.app", "ranchu-tank")}
              className="rounded-xl bg-background px-2.5 py-1.5 text-left text-xs ring-1 ring-border hover:bg-accent"
            >
              <span className="block font-medium text-foreground">Marina</span>
              <span className="text-[11px] text-muted-foreground">AquaHydro (#1)</span>
            </button>
            <button
              type="button"
              onClick={() => fillDemo("arman@aquahydro.app", "north-bed")}
              className="rounded-xl bg-background px-2.5 py-1.5 text-left text-xs ring-1 ring-border hover:bg-accent"
            >
              <span className="block font-medium text-foreground">Arman</span>
              <span className="text-[11px] text-muted-foreground">North Bed (#2)</span>
            </button>
          </div>
        </div>
      </form>
    </main>
  );
}
