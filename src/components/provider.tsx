"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { ControlPatch, Greenhouse, SettingsPatch } from "@/data/types";

type Status = "loading" | "ready" | "anonymous" | "error";

type GreenhouseContextValue = {
  data: Greenhouse | null;
  status: Status;
  offline: boolean;
  error: string | null;
  refreshing: boolean;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  toggleDevice: (id: string, on: boolean) => Promise<void>;
  updateControls: (patch: ControlPatch) => Promise<void>;
  saveSettings: (patch: SettingsPatch) => Promise<void>;
  setAutoMode: (autoMode: boolean) => Promise<void>;
};

const GreenhouseContext = createContext<GreenhouseContextValue | null>(null);
const packedInApp = process.env.NEXT_PUBLIC_APK === "1";
const API_BASE = packedInApp
  ? process.env.NEXT_PUBLIC_API_BASE || "https://greenwater-bay.vercel.app"
  : "";
const TOKEN_KEY = "aquahydro-token";
const FETCH_TIMEOUT_MS = 4500;

function readStoredToken() {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeStoredToken(token: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = readStoredToken();
  return {
    ...(token ? { authorization: `Bearer ${token}` } : {}),
    ...(extra ?? {}),
  };
}

function isNetworkFailure(caught: unknown) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  if (caught instanceof TypeError) return true;
  if (caught instanceof DOMException && caught.name === "AbortError") return true;
  if (caught instanceof Error) {
    return /failed to fetch|network|load failed|abort|timed out/i.test(caught.message);
  }
  return false;
}

async function fetchWithTimeout(url: string, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

export function GreenhouseProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Greenhouse | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const lastNotifiedSig = useRef<string>("");

  const maybeNotifyBrowser = useCallback((next: Greenhouse) => {
    if (!next.currentOutliers || next.currentOutliers.length === 0) {
      lastNotifiedSig.current = "";
      return;
    }
    const sig = next.currentOutliers.map((o) => `${o.parameter}:${o.value}`).join("|");
    if (sig === lastNotifiedSig.current) return;
    lastNotifiedSig.current = sig;
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
      const summary = next.currentOutliers.map((o) => `${o.parameter}: ${o.value} ${o.unit} (${o.note})`).join("; ");
      try {
        new Notification(`${next.settings.greenhouseName} Alert`, { body: summary });
      } catch {
        // ignore notification errors on unsupported webviews
      }
    }
  }, []);

  const refresh = useCallback(
    async (manual = false) => {
      if (packedInApp && !readStoredToken()) {
        setData(null);
        setError(null);
        setStatus("anonymous");
        setRefreshing(false);
        return;
      }
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setOffline(true);
        setError("No internet connection. Waiting for network to return…");
        setStatus((current) => (current === "ready" ? "ready" : "error"));
        setRefreshing(false);
        return;
      }
      if (manual) setRefreshing(true);
      try {
        const response = await fetchWithTimeout(`${API_BASE}/api/greenhouse`, {
          cache: "no-store",
          headers: authHeaders(),
        });
        setOffline(false);
        if (response.status === 401) {
          writeStoredToken(null);
          setData(null);
          setError(null);
          setStatus("anonymous");
          return;
        }
        const body = (await response.json()) as Greenhouse & { error?: string };
        if (!response.ok) throw new Error(body.error || "The database did not answer.");
        setData(body);
        maybeNotifyBrowser(body);
        setError(null);
        setStatus("ready");
      } catch (caught) {
        if (isNetworkFailure(caught)) {
          setOffline(true);
          setError("No internet connection. Waiting for network to return…");
        } else {
          const message = caught instanceof Error ? caught.message : "The database did not answer.";
          setError(message);
        }
        setStatus((current) => (current === "ready" ? "ready" : "error"));
      } finally {
        setRefreshing(false);
      }
    },
    [maybeNotifyBrowser],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setOffline(true);
        throw new Error("No internet connection. Turn on Wi-Fi or mobile data to sign in.");
      }
      let response: Response;
      try {
        response = await fetchWithTimeout(`${API_BASE}/api/login`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
      } catch (caught) {
        if (isNetworkFailure(caught)) {
          setOffline(true);
          throw new Error("No internet connection. Turn on Wi-Fi or mobile data to sign in.");
        }
        throw caught;
      }
      setOffline(false);
      const body = (await response.json()) as { token?: string; error?: string };
      if (!response.ok) throw new Error(body.error || "That email or password is wrong.");
      if (body.token) writeStoredToken(body.token);
      await refresh(false);
    },
    [refresh],
  );

  const logout = useCallback(async () => {
    writeStoredToken(null);
    if (!packedInApp) {
      await fetchWithTimeout(`${API_BASE}/api/logout`, { method: "POST", headers: authHeaders() }).catch(() => null);
    }
    setData(null);
    setError(null);
    setStatus("anonymous");
  }, []);

  const toggleDevice = useCallback(
    async (id: string, on: boolean) => {
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setOffline(true);
        throw new Error("No internet connection. Cannot switch device while offline.");
      }
      let response: Response;
      try {
        response = await fetchWithTimeout(`${API_BASE}/api/devices`, {
          method: "POST",
          headers: authHeaders({ "content-type": "application/json" }),
          body: JSON.stringify({ id, on }),
        });
      } catch (caught) {
        if (isNetworkFailure(caught)) {
          setOffline(true);
          throw new Error("No internet connection. Cannot switch device while offline.");
        }
        throw caught;
      }
      setOffline(false);
      const body = (await response.json()) as Greenhouse & { error?: string };
      if (!response.ok) throw new Error(body.error || "The device did not change.");
      setData(body);
      maybeNotifyBrowser(body);
      setError(null);
      setStatus("ready");
    },
    [maybeNotifyBrowser],
  );

  const saveSettings = useCallback(
    async (patch: SettingsPatch) => {
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setOffline(true);
        throw new Error("No internet connection. Cannot save settings while offline.");
      }
      let response: Response;
      try {
        response = await fetchWithTimeout(`${API_BASE}/api/settings`, {
          method: "PATCH",
          headers: authHeaders({ "content-type": "application/json" }),
          body: JSON.stringify(patch),
        });
      } catch (caught) {
        if (isNetworkFailure(caught)) {
          setOffline(true);
          throw new Error("No internet connection. Cannot save settings while offline.");
        }
        throw caught;
      }
      setOffline(false);
      const body = (await response.json()) as Greenhouse & { error?: string };
      if (!response.ok) throw new Error(body.error || "Settings did not save.");
      setData(body);
      maybeNotifyBrowser(body);
      setError(null);
      setStatus("ready");
    },
    [maybeNotifyBrowser],
  );

  const updateControls = useCallback(
    async (patch: ControlPatch) => {
      await saveSettings(patch);
    },
    [saveSettings],
  );

  const setAutoMode = useCallback(
    async (autoMode: boolean) => {
      await saveSettings({ autoMode });
    },
    [saveSettings],
  );

  useEffect(() => {
    void refresh(false);
  }, [refresh]);

  useEffect(() => {
    function handleOffline() {
      setOffline(true);
      setError("No internet connection. Waiting for network to return…");
    }
    function handleOnline() {
      setOffline(false);
      void refresh(false);
    }
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, [refresh]);

  useEffect(() => {
    if (status !== "ready" && status !== "error") return;
    const timer = window.setInterval(() => {
      void refresh(false);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [status, refresh]);

  return (
    <GreenhouseContext.Provider
      value={{
        data,
        status,
        offline,
        error,
        refreshing,
        refresh: () => refresh(true),
        login,
        logout,
        toggleDevice,
        updateControls,
        saveSettings,
        setAutoMode,
      }}
    >
      {children}
    </GreenhouseContext.Provider>
  );
}

export function useGreenhouse() {
  const value = useContext(GreenhouseContext);
  if (!value) throw new Error("useGreenhouse must be used inside GreenhouseProvider");
  return value;
}
