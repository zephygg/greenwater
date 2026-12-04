"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { accountFor } from "@/data/accounts";
import { assemble } from "@/data/assemble";
import { buildSeed } from "@/data/seed";
import type { ControlPatch, Greenhouse } from "@/data/types";

type Status = "loading" | "ready" | "anonymous" | "error";

type GreenhouseContextValue = {
  data: Greenhouse | null;
  status: Status;
  error: string | null;
  refreshing: boolean;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  toggleDevice: (id: string, on: boolean) => Promise<void>;
  updateControls: (patch: ControlPatch) => Promise<void>;
};

const GreenhouseContext = createContext<GreenhouseContextValue | null>(null);
const packedInApp = process.env.NEXT_PUBLIC_APK === "1";
const LOCAL_KEY = "aquahydro-user";
const DEVICE_KEY_PREFIX = "aquahydro-devices-";
const CONTROL_KEY_PREFIX = "aquahydro-controls-";

type LocalUser = { email: string; name: string; greenhouseId: number };

function readLocalDeviceOverrides(greenhouseId: number): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(`${DEVICE_KEY_PREFIX}${greenhouseId}`);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function writeLocalDeviceOverride(greenhouseId: number, deviceId: string, on: boolean) {
  const next = { ...readLocalDeviceOverrides(greenhouseId), [deviceId]: on };
  window.localStorage.setItem(`${DEVICE_KEY_PREFIX}${greenhouseId}`, JSON.stringify(next));
}

function readLocalControls(greenhouseId: number): ControlPatch {
  try {
    const raw = window.localStorage.getItem(`${CONTROL_KEY_PREFIX}${greenhouseId}`);
    return raw ? (JSON.parse(raw) as ControlPatch) : {};
  } catch {
    return {};
  }
}

function writeLocalControls(greenhouseId: number, patch: ControlPatch) {
  const next = { ...readLocalControls(greenhouseId), ...patch };
  window.localStorage.setItem(`${CONTROL_KEY_PREFIX}${greenhouseId}`, JSON.stringify(next));
}

function packedGreenhouse(greenhouseId: number) {
  const rows = buildSeed(new Date(), greenhouseId);
  const overrides = readLocalDeviceOverrides(greenhouseId);
  const controls = readLocalControls(greenhouseId);
  rows.devices = rows.devices.map((device) =>
    device.id in overrides ? { ...device, on: overrides[device.id] } : device,
  );
  rows.settings = { ...rows.settings, ...controls };
  return assemble(rows, "seed");
}

export function GreenhouseProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Greenhouse | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async (manual = false) => {
    if (packedInApp) {
      const raw = window.localStorage.getItem(LOCAL_KEY);
      if (!raw) {
        setData(null);
        setStatus("anonymous");
        setRefreshing(false);
        return;
      }
      const saved = JSON.parse(raw) as LocalUser;
      setData(packedGreenhouse(saved.greenhouseId));
      setError(null);
      setStatus("ready");
      setRefreshing(false);
      return;
    }
    if (manual) setRefreshing(true);
    try {
      const response = await fetch("/api/greenhouse", { cache: "no-store" });
      if (response.status === 401) {
        setData(null);
        setError(null);
        setStatus("anonymous");
        return;
      }
      const body = (await response.json()) as Greenhouse & { error?: string };
      if (!response.ok) throw new Error(body.error || "The database did not answer.");
      setData(body);
      setError(null);
      setStatus("ready");
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "The database did not answer.";
      setError(message);
      setStatus((current) => (current === "ready" ? "ready" : "error"));
    } finally {
      setRefreshing(false);
    }
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      if (packedInApp) {
        const account = await accountFor(email, password);
        if (!account) throw new Error("That email or password is wrong.");
        const saved: LocalUser = { email: account.email, name: account.name, greenhouseId: account.greenhouseId };
        window.localStorage.setItem(LOCAL_KEY, JSON.stringify(saved));
        setData(packedGreenhouse(account.greenhouseId));
        setError(null);
        setStatus("ready");
        return;
      }
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error || "That email or password is wrong.");
      await refresh(false);
    },
    [refresh],
  );

  const logout = useCallback(async () => {
    if (packedInApp) window.localStorage.removeItem(LOCAL_KEY);
    else await fetch("/api/logout", { method: "POST" });
    setData(null);
    setError(null);
    setStatus("anonymous");
  }, []);

  const toggleDevice = useCallback(async (id: string, on: boolean) => {
    if (packedInApp) {
      const raw = window.localStorage.getItem(LOCAL_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as LocalUser;
        writeLocalDeviceOverride(saved.greenhouseId, id, on);
      }
      setData((current) =>
        current
          ? { ...current, devices: current.devices.map((device) => (device.id === id ? { ...device, on } : device)) }
          : current,
      );
      return;
    }
    const response = await fetch("/api/devices", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, on }),
    });
    const body = (await response.json()) as Greenhouse & { error?: string };
    if (!response.ok) throw new Error(body.error || "The device did not change.");
    setData(body);
    setError(null);
    setStatus("ready");
  }, []);

  const updateControls = useCallback(async (patch: ControlPatch) => {
    if (packedInApp) {
      if (patch.waterTempTarget !== undefined && (patch.waterTempTarget < 14 || patch.waterTempTarget > 34)) {
        throw new Error("Heater target temperature must stay between 14 °C and 34 °C.");
      }
      const raw = window.localStorage.getItem(LOCAL_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as LocalUser;
        writeLocalControls(saved.greenhouseId, patch);
        setData(packedGreenhouse(saved.greenhouseId));
      }
      return;
    }
    const response = await fetch("/api/devices", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    });
    const body = (await response.json()) as Greenhouse & { error?: string };
    if (!response.ok) throw new Error(body.error || "Settings did not save.");
    setData(body);
    setError(null);
    setStatus("ready");
  }, []);

  useEffect(() => {
    void refresh(false);
  }, [refresh]);

  useEffect(() => {
    if (packedInApp || status !== "ready") return;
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
        error,
        refreshing,
        refresh: () => refresh(true),
        login,
        logout,
        toggleDevice,
        updateControls,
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
