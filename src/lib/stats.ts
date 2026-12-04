import type { Feeding, Reading, Settings } from "../data/types";

const WATER_TEMP_BAND = 2.5;

export type SeriesStats = {
  min: number;
  max: number;
  avg: number;
  swing: number;
  latest: number;
};

function roundTo(value: number, digits: number) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function seriesStats(values: number[], digits = 1): SeriesStats | null {
  if (values.length === 0) return null;
  let min = values[0];
  let max = values[0];
  let sum = 0;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
    sum += v;
  }
  return {
    min: roundTo(min, digits),
    max: roundTo(max, digits),
    avg: roundTo(sum / values.length, digits),
    swing: roundTo(max - min, digits),
    latest: roundTo(values[values.length - 1], digits),
  };
}

export function isReadingInRange(row: Reading, settings: Settings): boolean {
  const waterLow = settings.waterTempTarget - WATER_TEMP_BAND;
  const waterHigh = settings.waterTempTarget + WATER_TEMP_BAND;
  return (
    row.airTemp >= settings.airTempLow &&
    row.airTemp <= settings.airTempHigh &&
    row.humidity <= settings.humidityHigh &&
    row.moisture >= settings.moistureLow &&
    row.waterTemp >= waterLow &&
    row.waterTemp <= waterHigh &&
    row.waterPh >= settings.phLow &&
    row.waterPh <= settings.phHigh &&
    row.dissolvedOxygen >= settings.oxygenLow &&
    row.ammonia <= settings.ammoniaHigh
  );
}

export function countReadingWarnings(row: Reading, settings: Settings): number {
  const waterLow = settings.waterTempTarget - WATER_TEMP_BAND;
  const waterHigh = settings.waterTempTarget + WATER_TEMP_BAND;
  let warnings = 0;
  if (row.airTemp < settings.airTempLow || row.airTemp > settings.airTempHigh) warnings += 1;
  if (row.humidity > settings.humidityHigh) warnings += 1;
  if (row.moisture < settings.moistureLow) warnings += 1;
  if (row.waterTemp < waterLow || row.waterTemp > waterHigh) warnings += 1;
  if (row.waterPh < settings.phLow || row.waterPh > settings.phHigh) warnings += 1;
  if (row.dissolvedOxygen < settings.oxygenLow) warnings += 1;
  if (row.ammonia > settings.ammoniaHigh) warnings += 1;
  return warnings;
}

export function complianceRate(rows: Reading[], settings: Settings): number {
  if (rows.length === 0) return 100;
  const ok = rows.filter((row) => isReadingInRange(row, settings)).length;
  return Math.round((ok / rows.length) * 100);
}

/** Vapor Pressure Deficit (kPa) from air temperature (°C) and relative humidity (%). */
export function vpdKpa(airTemp: number, humidity: number): number {
  const svp = 0.61078 * Math.exp((17.27 * airTemp) / (airTemp + 237.3));
  const vpd = svp * (1 - Math.min(100, Math.max(0, humidity)) / 100);
  return roundTo(Math.max(0, vpd), 2);
}

/** Dew point (°C) using the Magnus approximation. */
export function dewPointC(airTemp: number, humidity: number): number {
  const rh = Math.min(100, Math.max(1, humidity));
  const a = 17.27;
  const b = 237.7;
  const alpha = (a * airTemp) / (b + airTemp) + Math.log(rh / 100);
  return roundTo((b * alpha) / (a - alpha), 1);
}

export type FeedingSummary = {
  meals: number;
  totalGrams: number;
  avgGrams: number;
  avgIntervalHours: number | null;
};

export function summarizeFeedings(feedings: Feeding[]): FeedingSummary {
  if (feedings.length === 0) {
    return { meals: 0, totalGrams: 0, avgGrams: 0, avgIntervalHours: null };
  }
  const sorted = [...feedings].sort((a, b) => new Date(a.fedAt).getTime() - new Date(b.fedAt).getTime());
  const totalGrams = sorted.reduce((sum, item) => sum + item.grams, 0);
  let avgIntervalHours: number | null = null;
  if (sorted.length >= 2) {
    const first = new Date(sorted[0].fedAt).getTime();
    const last = new Date(sorted[sorted.length - 1].fedAt).getTime();
    avgIntervalHours = roundTo((last - first) / 3_600_000 / (sorted.length - 1), 1);
  }
  return {
    meals: sorted.length,
    totalGrams: roundTo(totalGrams, 1),
    avgGrams: roundTo(totalGrams / sorted.length, 1),
    avgIntervalHours,
  };
}
