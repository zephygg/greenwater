import assert from "node:assert/strict";
import { accountFor } from "../src/data/accounts.ts";
import { evaluateAutomation, findAutomationUpdates } from "../src/data/automation.ts";
import { findOutliers } from "../src/data/ranges.ts";
import { buildSeed } from "../src/data/seed.ts";
import { validateFeedingInput, validateSettingsPatch } from "../src/data/validation.ts";
import {
  complianceRate,
  dewPointC,
  evaluateLoopHealth,
  isReadingInRange,
  seriesStats,
  summarizeFeedings,
  vpdKpa,
} from "../src/lib/stats.ts";
import { formatOutlier, toDisplayTemp } from "../src/lib/units.ts";

const now = new Date("2026-11-24T08:00:00Z"); // 13:00 Asia/Atyrau (inside 07:00-19:00 schedule)
const rows = buildSeed(now, 1);
const oldest = new Date(rows.history[0].recordedAt).getTime();
const newest = new Date(rows.history[rows.history.length - 1].recordedAt).getTime();
const parameters = [
  "airTemp",
  "humidity",
  "moisture",
  "light",
  "waterTemp",
  "waterPh",
  "dissolvedOxygen",
  "ammonia",
] as const;

assert.ok(rows.history.length >= 8, "history needs several days of rows");
assert.ok(newest - oldest >= 7 * 24 * 60 * 60 * 1000, "history spans at least 7 days");
assert.ok(rows.devices.filter((device) => typeof device.on === "boolean").length >= 3);
assert.ok(rows.settings.greenhouseName.length > 0);
assert.equal(rows.settings.lightOnHour, 7);
assert.equal(rows.settings.lightOffHour, 19);
assert.equal(rows.settings.autoMode, false);
assert.ok(parameters.every((key) => rows.history.every((row) => Number.isFinite(row[key]))));
assert.ok(rows.history.some((row) => row.airTemp === 45), "test data includes 45 °C");
assert.ok(rows.history.some((row) => row.humidity === 92), "test data includes 92% humidity");
assert.ok(rows.history.some((row) => row.waterTemp === 27.4), "test data includes warm water spike");
assert.ok(rows.history.some((row) => row.dissolvedOxygen === 5.1), "test data includes low oxygen dip");
assert.ok(rows.history.some((row) => row.ammonia === 0.32), "test data includes ammonia spike");

const outliers = findOutliers(rows.history, rows.settings);
assert.ok(outliers.some((item) => item.value === 45 && item.parameter === "Air temperature"));
assert.ok(outliers.some((item) => item.value === 92 && item.parameter === "Humidity"));
assert.ok(outliers.some((item) => item.value === 27.4 && item.parameter === "Water temperature"));
assert.ok(outliers.some((item) => item.value === 5.1 && item.parameter === "Dissolved oxygen"));
assert.ok(outliers.some((item) => item.value === 0.32 && item.parameter === "Ammonia"));

const latestReading = rows.history[rows.history.length - 1];
assert.ok(isReadingInRange(latestReading, rows.settings), "the newest row stays inside safe ranges");

// Week 5 M4: Automatic rules turn devices ON and OFF dynamically
const dryReading = { ...latestReading, moisture: 20, airTemp: 45, waterTemp: 21 };
const activeRules = evaluateAutomation(dryReading, { ...rows.settings, autoMode: true }, now);
assert.equal(activeRules.find((r) => r.deviceId === "irrigation")?.desiredOn, true, "soil 20% < 35% turns irrigation ON");
assert.equal(activeRules.find((r) => r.deviceId === "ventilation")?.desiredOn, true, "air 45 °C > 28 °C turns ventilation ON");
assert.equal(activeRules.find((r) => r.deviceId === "heater")?.desiredOn, true, "water 21 °C < 24 °C turns heater ON");
assert.equal(activeRules.find((r) => r.deviceId === "lights")?.desiredOn, true, "13:00 Atyrau inside 07-19 turns lights ON");

const recoveredRules = evaluateAutomation(
  { ...latestReading, moisture: 50, airTemp: 23, humidity: 65, waterTemp: 24.2 },
  { ...rows.settings, autoMode: true },
  new Date("2026-11-24T20:00:00Z"), // 01:00 Asia/Atyrau (night)
);
assert.equal(recoveredRules.find((r) => r.deviceId === "irrigation")?.desiredOn, false, "soil 50% >= 35% turns irrigation OFF");
assert.equal(recoveredRules.find((r) => r.deviceId === "ventilation")?.desiredOn, false, "nominal air turns ventilation OFF");
assert.equal(recoveredRules.find((r) => r.deviceId === "heater")?.desiredOn, false, "nominal water turns heater OFF");
assert.equal(recoveredRules.find((r) => r.deviceId === "lights")?.desiredOn, false, "01:00 Atyrau outside 07-19 turns lights OFF");
assert.ok(findAutomationUpdates(rows.devices, activeRules).length > 0);

// Week 5 M5: Active currentOutliers populated immediately when current reading goes out of range
const currentOutliers = findOutliers([dryReading], rows.settings);
assert.ok(currentOutliers.some((o) => o.parameter === "Air temperature" && o.value === 45));
assert.ok(currentOutliers.some((o) => o.parameter === "Soil moisture" && o.value === 20));

// Week 5 M7: Settings validation rejects -50% and inverted thresholds, accepts valid updates
assert.throws(() => validateSettingsPatch({ moistureLow: -50 }, rows.settings), /between 5% and 95%/);
assert.throws(() => validateSettingsPatch({ humidityHigh: -50 }, rows.settings), /between 20% and 100%/);
assert.throws(() => validateSettingsPatch({ airTempLow: 30, airTempHigh: 25 }, rows.settings), /strictly lower/);
assert.throws(() => validateSettingsPatch({ lightOnHour: 10, lightOffHour: 10 }, rows.settings), /same hour/);
const updatedPatch = validateSettingsPatch({ moistureLow: 60, units: "imperial", autoMode: true }, rows.settings);
assert.equal(updatedPatch.moistureLow, 60);
const updatedAuto = evaluateAutomation(latestReading, { ...rows.settings, ...updatedPatch }, now);
assert.equal(
  updatedAuto.find((r) => r.deviceId === "irrigation")?.desiredOn,
  true,
  "raising moistureLow threshold above current soil moisture turns irrigation ON immediately",
);

// Units conversion check
assert.equal(toDisplayTemp(25, "imperial", 1), 77);
assert.equal(formatOutlier(currentOutliers[0], "imperial").unitText !== "", true);

const airStats = seriesStats(rows.history.map((r) => r.airTemp), 1);
assert.ok(airStats && airStats.max === 45 && airStats.min < airStats.avg);
const rate = complianceRate(rows.history, rows.settings);
assert.ok(rate > 70 && rate < 100);
assert.ok(vpdKpa(23, 68) > 0 && dewPointC(23, 68) < 23);
const feedSummary = summarizeFeedings(rows.feedings);
assert.equal(feedSummary.meals, 4);
assert.equal(feedSummary.totalGrams, 34);

// Week 6 extra feature: Feeding validation + Loop Health + extreme DB stress hardening
assert.throws(() => validateFeedingInput({ grams: -10 }), /between 1 g and 50 g/);
assert.throws(() => validateFeedingInput({ grams: 0 }), /between 1 g and 50 g/);
assert.throws(() => validateFeedingInput({ grams: 200 }), /between 1 g and 50 g/);
assert.throws(() => validateFeedingInput({ grams: Number.NaN }), /between 1 g and 50 g/);
assert.throws(() => validateFeedingInput({ grams: 8, note: "x".repeat(141) }), /140 characters/);
const cleanMeal = validateFeedingInput({ grams: 8.5, note: "Evening pellets" });
assert.deepEqual(cleanMeal, { grams: 8.5, note: "Evening pellets" });
assert.deepEqual(validateFeedingInput({ grams: 8.4 }), { grams: 8.5, note: "Logged from phone." });

const nominalHealth = evaluateLoopHealth(latestReading, rows.settings, rows.feedings, now);
assert.ok(Number.isFinite(nominalHealth.score) && nominalHealth.score === 100);
assert.equal(nominalHealth.riskLevel, "safe");
assert.equal(nominalHealth.gramsLast24h, 8);

const extremeReading = {
  ...latestReading,
  airTemp: -250,
  humidity: 150,
  moisture: -30,
  ammonia: 1.5,
};
assert.ok(Number.isFinite(vpdKpa(extremeReading.airTemp, extremeReading.humidity)), "vpdKpa resists extreme values");
assert.ok(Number.isFinite(dewPointC(extremeReading.airTemp, extremeReading.humidity)), "dewPointC resists extreme values");
const extremeStats = seriesStats([Number.NaN, extremeReading.airTemp, 24], 1);
assert.ok(extremeStats && Number.isFinite(extremeStats.avg) && extremeStats.min === -250 && extremeStats.max === 24);
const extremeOutliers = findOutliers([extremeReading], rows.settings);
assert.ok(extremeOutliers.some((o) => o.parameter === "Air temperature"));
assert.ok(extremeOutliers.some((o) => o.parameter === "Humidity"));
assert.ok(extremeOutliers.some((o) => o.parameter === "Soil moisture"));
assert.ok(extremeOutliers.some((o) => o.parameter === "Ammonia"));
const extremeHealth = evaluateLoopHealth(extremeReading, rows.settings, rows.feedings, now);
assert.ok(Number.isFinite(extremeHealth.score) && extremeHealth.score >= 0 && extremeHealth.score <= 100);
assert.equal(extremeHealth.riskLevel, "high");

const lowBoundOutliers = findOutliers(
  [{ ...latestReading, humidity: 5, moisture: 120, ammonia: -0.5 }],
  rows.settings,
);
assert.ok(lowBoundOutliers.some((o) => o.parameter === "Humidity" && o.note === "Below 15%"));
assert.ok(lowBoundOutliers.some((o) => o.parameter === "Soil moisture" && o.note === "Above 100%"));
assert.ok(lowBoundOutliers.some((o) => o.parameter === "Ammonia" && o.note === "Below 0 mg/L"));

const other = buildSeed(now, 2);
assert.equal(other.settings.greenhouseName, "North Bed");
assert.equal(complianceRate(other.history, other.settings), 100);

const marina = await accountFor("marina@aquahydro.app", "ranchu-tank");
const arman = await accountFor("arman@aquahydro.app", "north-bed");
const wrong = await accountFor("marina@aquahydro.app", "nope");
assert.equal(marina?.greenhouseId, 1);
assert.equal(arman?.greenhouseId, 2);
assert.equal(wrong, null);

console.log(
  `seed & week-6 ok: ${rows.history.length} readings × ${parameters.length} sensors, M4 auto rules, M5 alerts, M7 validation, feeding interlock & extreme stress tests verified`,
);
