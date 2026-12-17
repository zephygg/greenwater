import type { Device, Feeding, GreenhouseRows, Reading, Settings } from "./types";

/** Daylight for the sample follows Atyrau, the same zone as src/lib/zone.ts. */
const ZONE = "Asia/Atyrau";

export const SETTINGS: Settings = {
  greenhouseName: "AquaHydro",
  locale: "English",
  units: "metric",
  autoMode: false,
  airTempLow: 18,
  airTempHigh: 28,
  humidityHigh: 85,
  moistureLow: 35,
  waterTempTarget: 24,
  phLow: 6.5,
  phHigh: 7.6,
  oxygenLow: 5.5,
  ammoniaHigh: 0.25,
  lightOnHour: 7,
  lightOffHour: 19,
};

export const DEVICES: Device[] = [
  { id: "irrigation", name: "Irrigation", on: false },
  { id: "ventilation", name: "Ventilation", on: true },
  { id: "lights", name: "Grow lights", on: true },
  { id: "heater", name: "Water heater", on: false },
  { id: "feeder", name: "Feeder", on: false },
];

const NORTH_SETTINGS: Settings = {
  greenhouseName: "North Bed",
  locale: "English",
  units: "metric",
  autoMode: false,
  airTempLow: 16,
  airTempHigh: 26,
  humidityHigh: 80,
  moistureLow: 40,
  waterTempTarget: 22,
  phLow: 6.6,
  phHigh: 7.5,
  oxygenLow: 6.0,
  ammoniaHigh: 0.2,
  lightOnHour: 8,
  lightOffHour: 20,
};

const NORTH_DEVICES: Device[] = [
  { id: "irrigation", name: "Irrigation", on: true },
  { id: "ventilation", name: "Ventilation", on: false },
  { id: "lights", name: "Grow lights", on: false },
  { id: "heater", name: "Water heater", on: true },
  { id: "feeder", name: "Feeder", on: false },
];

function hourInZone(when: Date) {
  return Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: ZONE,
      hour: "numeric",
      hourCycle: "h23",
    }).format(when),
  );
}

function round(value: number, digits = 1) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function readingAt(when: Date, hoursAgo: number): Reading {
  const hour = hourInZone(when);
  const daylight = hour >= 7 && hour <= 19;
  const daily = Math.sin((hoursAgo / 24) * Math.PI * 2);
  const slow = Math.sin((hoursAgo / 24) * Math.PI);
  return {
    recordedAt: when.toISOString(),
    airTemp: hoursAgo === 48 ? 45 : round(23 + daily * 1.4),
    humidity: hoursAgo === 72 ? 92 : Math.round(68 + daily * 4),
    moisture: Math.round(48 + slow * 6),
    light: daylight ? 8 + (hour - 7) : 0,
    waterTemp: hoursAgo === 48 ? 27.4 : round(24 + daily * 0.6),
    waterPh: round(7.05 + daily * 0.14, 2),
    dissolvedOxygen: hoursAgo === 48 ? 5.1 : round(7.3 - daily * 0.3),
    ammonia: hoursAgo === 24 ? 0.32 : round(0.04 + Math.max(0, slow) * 0.04, 2),
  };
}

/** Eight days of readings, one row every six hours. Greenhouse 1 includes heat, humidity, oxygen, and ammonia outliers. */
export function buildSeed(now: Date, greenhouseId = 1): GreenhouseRows {
  const history: Reading[] = [];
  for (let hoursAgo = 192; hoursAgo >= 0; hoursAgo -= 6) {
    const when = new Date(now.getTime() - hoursAgo * 60 * 60 * 1000);
    history.push(greenhouseId === 2 ? northReading(when, hoursAgo) : readingAt(when, hoursAgo));
  }
  if (greenhouseId === 2) {
    return {
      settings: NORTH_SETTINGS,
      devices: NORTH_DEVICES.map((device) => ({ ...device })),
      history,
      feedings: [
        feeding(now, 100, 6, "Light feed. The bed is cooler."),
        feeding(now, 28, 6, "Evening feed."),
      ],
    };
  }
  return {
    settings: SETTINGS,
    devices: DEVICES.map((device) => ({ ...device })),
    history,
    feedings: buildFeedings(now),
  };
}

function northReading(when: Date, hoursAgo: number): Reading {
  const hour = hourInZone(when);
  const daylight = hour >= 7 && hour <= 19;
  const daily = Math.sin((hoursAgo / 24) * Math.PI * 2);
  return {
    recordedAt: when.toISOString(),
    airTemp: round(21 + daily * 0.8),
    humidity: Math.round(60 + daily * 3),
    moisture: Math.round(55 + Math.sin((hoursAgo / 24) * Math.PI) * 4),
    light: daylight ? 6 : 0,
    waterTemp: round(22 + daily * 0.4),
    waterPh: round(7.1 + daily * 0.08, 2),
    dissolvedOxygen: round(7.8 - daily * 0.2),
    ammonia: round(0.03 + Math.max(0, daily) * 0.02, 2),
  };
}

function feeding(now: Date, hoursAgo: number, grams: number, note: string): Feeding {
  return {
    fedAt: new Date(now.getTime() - hoursAgo * 60 * 60 * 1000).toISOString(),
    grams,
    note,
  };
}

/** A few stored feedings. The newest is a few hours ago, so it still falls on today. */
export function buildFeedings(now: Date): Feeding[] {
  return [
    feeding(now, 150, 8, "Morning feed. They finished it."),
    feeding(now, 78, 8, "Evening feed."),
    feeding(now, 30, 10, "A little extra. Watch the water."),
    feeding(now, 4, 8, "Morning feed. They finished it."),
  ];
}
