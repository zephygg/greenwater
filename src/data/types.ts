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
  id?: number;
  fedAt: string;
  grams: number;
  note: string;
};

export type FeedingInput = {
  grams: number;
  note?: string;
};

export type Units = "metric" | "imperial";

export type Settings = {
  greenhouseName: string;
  locale: string;
  units: Units;
  autoMode: boolean;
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

export type SettingsPatch = {
  greenhouseName?: string;
  locale?: string;
  units?: Units;
  autoMode?: boolean;
  airTempLow?: number;
  airTempHigh?: number;
  humidityHigh?: number;
  moistureLow?: number;
  waterTempTarget?: number;
  phLow?: number;
  phHigh?: number;
  oxygenLow?: number;
  ammoniaHigh?: number;
  lightOnHour?: number;
  lightOffHour?: number;
};

export type ControlPatch = Pick<
  SettingsPatch,
  "waterTempTarget" | "lightOnHour" | "lightOffHour" | "autoMode"
>;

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

export type AutomationRule = {
  deviceId: string;
  desiredOn: boolean;
  reason: string;
};

export type Greenhouse = {
  source: "supabase" | "seed";
  settings: Settings;
  current: Reading;
  devices: Device[];
  history: Reading[];
  feedings: Feeding[];
  outliers: Outlier[];
  currentOutliers: Outlier[];
  automation: AutomationRule[];
};

export type GreenhouseRows = {
  settings: Settings;
  devices: Device[];
  history: Reading[];
  feedings: Feeding[];
};
