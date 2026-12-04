export type Reading = {
  recordedAt: string;
  airTemp: number;
  humidity: number;
  moisture: number;
  light: number;
  waterTemp: number;
  waterPh: number;
  dissolvedOxygen: number;
  ammonia: number;
};

export type Device = {
  id: string;
  name: string;
  on: boolean;
};

export type Feeding = {
  fedAt: string;
  grams: number;
  note: string;
};

export type Settings = {
  greenhouseName: string;
  locale: string;
  units: string;
  airTempLow: number;
  airTempHigh: number;
  humidityHigh: number;
  moistureLow: number;
  waterTempTarget: number;
  phLow: number;
  phHigh: number;
  oxygenLow: number;
  ammoniaHigh: number;
  lightOnHour: number;
  lightOffHour: number;
};

export type ControlPatch = {
  waterTempTarget?: number;
  lightOnHour?: number;
  lightOffHour?: number;
};

export type OutlierParameter =
  | "Air temperature"
  | "Humidity"
  | "Soil moisture"
  | "Water temperature"
  | "Water pH"
  | "Dissolved oxygen"
  | "Ammonia";

export type Outlier = {
  recordedAt: string;
  parameter: OutlierParameter;
  value: number;
  unit: string;
  note: string;
};

export type Greenhouse = {
  source: "supabase" | "seed";
  settings: Settings;
  current: Reading;
  devices: Device[];
  history: Reading[];
  feedings: Feeding[];
  outliers: Outlier[];
};

export type GreenhouseRows = {
  settings: Settings;
  devices: Device[];
  history: Reading[];
  feedings: Feeding[];
};
