import { evaluateAutomation } from "./automation";
import { DataError } from "./errors";
import { findOutliers } from "./ranges";
import type { Greenhouse, GreenhouseRows } from "./types";

export function assemble(rows: GreenhouseRows, source: Greenhouse["source"], now = new Date()): Greenhouse {
  const current = rows.history[rows.history.length - 1];
  if (!current) throw new DataError("The readings table is empty.");
  return {
    source,
    settings: rows.settings,
    current,
    devices: rows.devices,
    history: rows.history,
    feedings: rows.feedings,
    outliers: findOutliers(rows.history, rows.settings),
    currentOutliers: findOutliers([current], rows.settings),
    automation: evaluateAutomation(current, rows.settings, now),
  };
}
