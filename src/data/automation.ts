import type { AutomationRule, Device, Reading, Settings } from "./types";

const ZONE = "Asia/Atyrau";

function padHour(hour: number) {
  return `${String(hour).padStart(2, "0")}:00`;
}

export function isHourInSchedule(hour: number, onHour: number, offHour: number): boolean {
  if (onHour === offHour) return false;
  return offHour > onHour ? hour >= onHour && hour < offHour : hour >= onHour || hour < offHour;
}

export function hourInAtyrau(when: Date): number {
  return Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: ZONE,
      hour: "numeric",
      hourCycle: "h23",
    }).format(when),
  );
}

/**
 * Evaluates M4 automatic greenhouse rules from the latest reading and saved settings.
 * Turns actuators both ON and OFF dynamically whenever readings or thresholds change:
 * - Irrigation: ON when soil moisture < moistureLow; OFF when >= moistureLow
 * - Ventilation: ON when airTemp > airTempHigh OR humidity > humidityHigh; OFF otherwise
 * - Water heater: ON when waterTemp < waterTempTarget - 0.3 °C; OFF when >= target - 0.3 °C
 * - Grow lights: ON during scheduled Atyrau photoperiod [lightOnHour, lightOffHour); OFF outside
 */
export function evaluateAutomation(current: Reading, settings: Settings, now = new Date()): AutomationRule[] {
  const needWater = current.moisture < settings.moistureLow;
  const irrigationRule: AutomationRule = {
    deviceId: "irrigation",
    desiredOn: needWater,
    reason: needWater
      ? `Soil ${current.moisture.toFixed(0)}% < ${settings.moistureLow}% limit → Irrigation ON`
      : `Soil ${current.moisture.toFixed(0)}% ≥ ${settings.moistureLow}% limit → Irrigation OFF`,
  };

  const tooHot = current.airTemp > settings.airTempHigh;
  const tooHumid = current.humidity > settings.humidityHigh;
  const needVent = tooHot || tooHumid;
  let ventReason = `Air ${current.airTemp.toFixed(1)} °C & humidity ${current.humidity.toFixed(0)}% nominal → Ventilation OFF`;
  if (tooHot && tooHumid) {
    ventReason = `Air ${current.airTemp.toFixed(1)} °C & humidity ${current.humidity.toFixed(0)}% above limits → Ventilation ON`;
  } else if (tooHot) {
    ventReason = `Air ${current.airTemp.toFixed(1)} °C > ${settings.airTempHigh} °C limit → Ventilation ON`;
  } else if (tooHumid) {
    ventReason = `Humidity ${current.humidity.toFixed(0)}% > ${settings.humidityHigh}% limit → Ventilation ON`;
  }
  const ventilationRule: AutomationRule = {
    deviceId: "ventilation",
    desiredOn: needVent,
    reason: ventReason,
  };

  const heaterCutoff = Number((settings.waterTempTarget - 0.3).toFixed(2));
  const needHeat = current.waterTemp < heaterCutoff;
  const heaterRule: AutomationRule = {
    deviceId: "heater",
    desiredOn: needHeat,
    reason: needHeat
      ? `Water ${current.waterTemp.toFixed(1)} °C below ${settings.waterTempTarget.toFixed(1)} °C target → Heater ON`
      : `Water ${current.waterTemp.toFixed(1)} °C at/above ${settings.waterTempTarget.toFixed(1)} °C target → Heater OFF`,
  };

  const hour = hourInAtyrau(now);
  const inWindow = isHourInSchedule(hour, settings.lightOnHour, settings.lightOffHour);
  const scheduleLabel = `${padHour(settings.lightOnHour)}–${padHour(settings.lightOffHour)}`;
  const lightsRule: AutomationRule = {
    deviceId: "lights",
    desiredOn: inWindow,
    reason: inWindow
      ? `Atyrau ${padHour(hour)} inside ${scheduleLabel} schedule → Lights ON`
      : `Atyrau ${padHour(hour)} outside ${scheduleLabel} schedule → Lights OFF`,
  };

  return [irrigationRule, ventilationRule, lightsRule, heaterRule];
}

export function findAutomationUpdates(
  devices: Device[],
  rules: AutomationRule[],
): Array<{ id: string; on: boolean }> {
  const updates: Array<{ id: string; on: boolean }> = [];
  for (const rule of rules) {
    const existing = devices.find((d) => d.id === rule.deviceId);
    if (existing && existing.on !== rule.desiredOn) {
      updates.push({ id: rule.deviceId, on: rule.desiredOn });
    }
  }
  return updates;
}
