import type { Settings, SettingsPatch } from "./types";

function fail(message: string): never {
  throw new RangeError(message);
}

function roundStep(value: number, step: number) {
  return Math.round(value / step) * step;
}

function roundDigits(value: number, digits: number) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/**
 * Validates M7 settings & threshold updates, rejecting impossible, negative (e.g. -50%),
 * NaN, or inverted min/max bounds with clear user-facing DataError messages.
 */
export function validateSettingsPatch(raw: SettingsPatch, current?: Settings): SettingsPatch {
  const next: SettingsPatch = {};

  if (raw.greenhouseName !== undefined) {
    const name = String(raw.greenhouseName).trim();
    if (name.length < 2 || name.length > 40) {
      fail("Greenhouse name must be between 2 and 40 characters.");
    }
    next.greenhouseName = name;
  }

  if (raw.locale !== undefined) {
    const locale = String(raw.locale).trim();
    if (!locale || locale.length > 24) {
      fail("Choose a valid display language.");
    }
    next.locale = locale;
  }

  if (raw.units !== undefined) {
    if (raw.units !== "metric" && raw.units !== "imperial") {
      fail("Units must be either metric (°C) or imperial (°F).");
    }
    next.units = raw.units;
  }

  if (raw.autoMode !== undefined) {
    if (typeof raw.autoMode !== "boolean") {
      fail("Operating mode must be Manual or Automatic.");
    }
    next.autoMode = raw.autoMode;
  }

  if (raw.moistureLow !== undefined) {
    const m = Number(raw.moistureLow);
    if (!Number.isFinite(m) || m < 5 || m > 95) {
      fail("Soil moisture threshold must stay between 5% and 95% (cannot be negative or over 95%).");
    }
    next.moistureLow = Math.round(m);
  }

  if (raw.humidityHigh !== undefined) {
    const h = Number(raw.humidityHigh);
    if (!Number.isFinite(h) || h < 20 || h > 100) {
      fail("Humidity high limit must stay between 20% and 100%.");
    }
    next.humidityHigh = Math.round(h);
  }

  if (raw.airTempLow !== undefined) {
    const low = Number(raw.airTempLow);
    if (!Number.isFinite(low) || low < 0 || low > 45) {
      fail("Air low threshold must stay between 0 °C and 45 °C.");
    }
    next.airTempLow = roundDigits(low, 1);
  }

  if (raw.airTempHigh !== undefined) {
    const high = Number(raw.airTempHigh);
    if (!Number.isFinite(high) || high < 5 || high > 50) {
      fail("Air high threshold must stay between 5 °C and 50 °C.");
    }
    next.airTempHigh = roundDigits(high, 1);
  }

  const effectiveAirLow = next.airTempLow ?? current?.airTempLow;
  const effectiveAirHigh = next.airTempHigh ?? current?.airTempHigh;
  if (effectiveAirLow !== undefined && effectiveAirHigh !== undefined && effectiveAirLow >= effectiveAirHigh) {
    fail("Air temperature low limit must be strictly lower than the high limit.");
  }

  if (raw.waterTempTarget !== undefined) {
    const t = Number(raw.waterTempTarget);
    if (!Number.isFinite(t) || t < 14 || t > 34) {
      fail("Heater target temperature must stay between 14 °C and 34 °C.");
    }
    next.waterTempTarget = roundDigits(roundStep(t, 0.5), 1);
  }

  if (raw.phLow !== undefined) {
    const pLow = Number(raw.phLow);
    if (!Number.isFinite(pLow) || pLow < 4.5 || pLow > 9.0) {
      fail("Water pH low threshold must stay between 4.5 and 9.0.");
    }
    next.phLow = roundDigits(pLow, 2);
  }

  if (raw.phHigh !== undefined) {
    const pHigh = Number(raw.phHigh);
    if (!Number.isFinite(pHigh) || pHigh < 5.0 || pHigh > 9.5) {
      fail("Water pH high threshold must stay between 5.0 and 9.5.");
    }
    next.phHigh = roundDigits(pHigh, 2);
  }

  const effectivePhLow = next.phLow ?? current?.phLow;
  const effectivePhHigh = next.phHigh ?? current?.phHigh;
  if (effectivePhLow !== undefined && effectivePhHigh !== undefined && effectivePhLow >= effectivePhHigh) {
    fail("Water pH low threshold must be strictly lower than pH high.");
  }

  if (raw.oxygenLow !== undefined) {
    const ox = Number(raw.oxygenLow);
    if (!Number.isFinite(ox) || ox < 2 || ox > 12) {
      fail("Dissolved oxygen threshold must stay between 2.0 and 12.0 mg/L.");
    }
    next.oxygenLow = roundDigits(ox, 1);
  }

  if (raw.ammoniaHigh !== undefined) {
    const nh3 = Number(raw.ammoniaHigh);
    if (!Number.isFinite(nh3) || nh3 < 0.05 || nh3 > 2.0) {
      fail("Ammonia limit must stay between 0.05 and 2.00 mg/L.");
    }
    next.ammoniaHigh = roundDigits(nh3, 2);
  }

  if (raw.lightOnHour !== undefined) {
    const h = Number(raw.lightOnHour);
    if (!Number.isInteger(h) || h < 0 || h > 23) {
      fail("Light start hour must be a whole hour from 0 to 23.");
    }
    next.lightOnHour = h;
  }

  if (raw.lightOffHour !== undefined) {
    const h = Number(raw.lightOffHour);
    if (!Number.isInteger(h) || h < 0 || h > 23) {
      fail("Light stop hour must be a whole hour from 0 to 23.");
    }
    next.lightOffHour = h;
  }

  const effectiveOn = next.lightOnHour ?? current?.lightOnHour;
  const effectiveOff = next.lightOffHour ?? current?.lightOffHour;
  if (effectiveOn !== undefined && effectiveOff !== undefined && effectiveOn === effectiveOff) {
    fail("Light on and off hours cannot be the same hour.");
  }

  return next;
}

/**
 * Validates interactive fish feeding logs (Week 6 extra feature) so impossible
 * portions (<= 0 g, > 50 g, NaN) or overly long notes are rejected cleanly.
 */
export function validateFeedingInput(raw: { grams?: unknown; note?: unknown }): { grams: number; note: string } {
  const grams = Number(raw.grams);
  if (!Number.isFinite(grams) || grams < 1 || grams > 50) {
    fail("Feeding portion must stay between 1 g and 50 g.");
  }
  const note = raw.note === undefined || raw.note === null ? "" : String(raw.note).trim();
  if (note.length > 140) {
    fail("Feeding note must be 140 characters or fewer.");
  }
  return {
    grams: roundDigits(roundStep(grams, 0.5), 1),
    note: note || "Logged from phone.",
  };
}
