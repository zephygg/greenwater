import assert from "node:assert/strict";
import { accountFor } from "../src/data/accounts.ts";
import { findOutliers } from "../src/data/ranges.ts";
import { buildSeed } from "../src/data/seed.ts";
import { complianceRate, dewPointC, isReadingInRange, seriesStats, summarizeFeedings, vpdKpa } from "../src/lib/stats.ts";

const now = new Date("2026-11-24T08:00:00Z");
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
assert.ok(rows.feedings.length >= 3, "the feeding log needs several stored meals");
assert.ok(rows.feedings.every((row) => row.grams > 0 && row.note.length > 0));

const airStats = seriesStats(rows.history.map((r) => r.airTemp), 1);
assert.ok(airStats && airStats.max === 45 && airStats.min < airStats.avg);
const rate = complianceRate(rows.history, rows.settings);
assert.ok(rate > 70 && rate < 100, "compliance rate reflects mostly nominal rows with test outliers");
assert.ok(vpdKpa(23, 68) > 0 && dewPointC(23, 68) < 23);
const feedSummary = summarizeFeedings(rows.feedings);
assert.equal(feedSummary.meals, 4);
assert.equal(feedSummary.totalGrams, 34);

const other = buildSeed(now, 2);
assert.equal(other.settings.greenhouseName, "North Bed");
assert.notEqual(
  other.devices.find((device) => device.id === "irrigation")?.on,
  rows.devices.find((d) => d.id === "irrigation")?.on,
);
assert.equal(complianceRate(other.history, other.settings), 100);

const marina = await accountFor("marina@aquahydro.app", "ranchu-tank");
const arman = await accountFor("arman@aquahydro.app", "north-bed");
const wrong = await accountFor("marina@aquahydro.app", "nope");
assert.equal(marina?.greenhouseId, 1);
assert.equal(arman?.greenhouseId, 2);
assert.equal(wrong, null);

console.log(
  `seed ok: ${rows.history.length} readings × ${parameters.length} sensors, ${rows.devices.length} devices, ${rows.feedings.length} feedings, ${outliers.length} outliers, ${rate}% in-range`,
);
