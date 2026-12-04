import type { Outlier, Reading, Settings } from "./types";

export const WATER_TEMP_BAND = 2.5;

export function findOutliers(history: Reading[], settings: Settings): Outlier[] {
  const found: Outlier[] = [];
  const waterLow = Number((settings.waterTempTarget - WATER_TEMP_BAND).toFixed(1));
  const waterHigh = Number((settings.waterTempTarget + WATER_TEMP_BAND).toFixed(1));

  for (const row of history) {
    if (row.airTemp < settings.airTempLow || row.airTemp > settings.airTempHigh) {
      found.push({
        recordedAt: row.recordedAt,
        parameter: "Air temperature",
        value: row.airTemp,
        unit: "°C",
        note:
          row.airTemp > settings.airTempHigh
            ? `Above ${settings.airTempHigh} °C`
            : `Below ${settings.airTempLow} °C`,
      });
    }
    if (row.humidity > settings.humidityHigh) {
      found.push({
        recordedAt: row.recordedAt,
        parameter: "Humidity",
        value: row.humidity,
        unit: "%",
        note: `Above ${settings.humidityHigh}%`,
      });
    }
    if (row.moisture < settings.moistureLow) {
      found.push({
        recordedAt: row.recordedAt,
        parameter: "Soil moisture",
        value: row.moisture,
        unit: "%",
        note: `Below ${settings.moistureLow}%`,
      });
    }
    if (row.waterTemp < waterLow || row.waterTemp > waterHigh) {
      found.push({
        recordedAt: row.recordedAt,
        parameter: "Water temperature",
        value: row.waterTemp,
        unit: "°C",
        note: row.waterTemp > waterHigh ? `Above ${waterHigh} °C` : `Below ${waterLow} °C`,
      });
    }
    if (row.waterPh < settings.phLow || row.waterPh > settings.phHigh) {
      found.push({
        recordedAt: row.recordedAt,
        parameter: "Water pH",
        value: row.waterPh,
        unit: "pH",
        note: row.waterPh > settings.phHigh ? `Above ${settings.phHigh} pH` : `Below ${settings.phLow} pH`,
      });
    }
    if (row.dissolvedOxygen < settings.oxygenLow) {
      found.push({
        recordedAt: row.recordedAt,
        parameter: "Dissolved oxygen",
        value: row.dissolvedOxygen,
        unit: "mg/L",
        note: `Below ${settings.oxygenLow} mg/L`,
      });
    }
    if (row.ammonia > settings.ammoniaHigh) {
      found.push({
        recordedAt: row.recordedAt,
        parameter: "Ammonia",
        value: row.ammonia,
        unit: "mg/L",
        note: `Above ${settings.ammoniaHigh} mg/L`,
      });
    }
  }
  return found.reverse();
}
