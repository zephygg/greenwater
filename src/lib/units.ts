import type { Outlier, Units } from "../data/types";

function roundTo(value: number, digits: number) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function tempUnit(units: Units): "°C" | "°F" {
  return units === "imperial" ? "°F" : "°C";
}

export function toDisplayTemp(celsius: number, units: Units, digits = 1): number {
  const val = units === "imperial" ? (celsius * 9) / 5 + 32 : celsius;
  return roundTo(val, digits);
}

export function toDisplayTempDelta(deltaCelsius: number, units: Units, digits = 1): number {
  const val = units === "imperial" ? (deltaCelsius * 9) / 5 : deltaCelsius;
  return roundTo(val, digits);
}

export function formatTempRange(lowC: number, highC: number, units: Units, digits = 1): string {
  const u = tempUnit(units);
  const low = toDisplayTemp(lowC, units, digits);
  const high = toDisplayTemp(highC, units, digits);
  return `${low}–${high} ${u}`;
}

export function formatOutlier(item: Outlier, units: Units): { valueText: string; unitText: string; noteText: string } {
  if (item.unit !== "°C" || units !== "imperial") {
    return { valueText: `${item.value}`, unitText: item.unit, noteText: item.note };
  }
  const fVal = toDisplayTemp(item.value, "imperial", 1);
  const convertedNote = item.note.replace(/(-?\d+(?:\.\d+)?)\s*°C/g, (_, numStr) => {
    const fLimit = toDisplayTemp(Number(numStr), "imperial", 1);
    return `${fLimit} °F`;
  });
  return {
    valueText: `${fVal}`,
    unitText: "°F",
    noteText: convertedNote,
  };
}
