# AquaHydro

A mobile-first web and Android app for aquaponics greenhouses: a ranchu tank, plant grow beds, and the autonomous rules, pumps, heater, and grow lights between them.

**Live Cloud App:** https://greenwater-bay.vercel.app

Weeks 1–5 of the Smart Greenhouse plan:

| Week | What is ready | Where |
| --- | --- | --- |
| 1 Idea | Name, user, extra feature, modules, roles | `docs/week-1-charter.md` |
| 2 Design | Colors, screens, data picture, stack, four walks | `docs/week-2-design.md` |
| 3 Skeleton & Data | Initial app skeleton & single-greenhouse schema | `week-3` branch |
| 4 Login, Dashboard & Control | `M1–M3` multi-account auth, 3s live polling, 8 sensors, switches, thermostat & light schedules | `week-4` branch |
| **5 Automation, Alerts, History, Settings & Offline (`M4–M8`)** | **Manual/Auto rules engine, global clickable alerts, X/Y-axis multi-sensor charts, validated threshold/unit editor & offline auto-recovery** | **`main` branch, `AquaHydro.apk` & Vercel** |

## Team

| Name | Role |
| --- | --- |
| Aruzhan | Idea, screens, design, and the written plan |
| Arnur | DB, backend, automation engine |
| Arslan | Frontend, API routes, session wiring |

## What's New in Week 5 (`M4–M8`)

1. **`M4` Operating Modes & Closed-Loop Automation (`src/data/automation.ts`):**
   - Segmented **Manual / Automatic** mode switch on `/devices` and `/settings` (`settings.auto_mode` in Supabase).
   - Dynamic threshold-driven rules turn actuators **both ON and OFF** automatically in Supabase whenever sensor readings or thresholds change:
     - **Irrigation:** Turns **ON** when `moisture < settings.moistureLow`, and **OFF** when `moisture >= settings.moistureLow`.
     - **Ventilation:** Turns **ON** when `airTemp > settings.airTempHigh` or `humidity > settings.humidityHigh`, and **OFF** when nominal.
     - **Water Heater:** Turns **ON** when `waterTemp < settings.waterTempTarget - 0.3 °C`, and **OFF** once at/above target.
     - **Grow Lights:** Turns **ON** inside the configured `Asia/Atyrau` photoperiod (`lightOnHour`–`lightOffHour`), and **OFF** overnight.
2. **`M5` Global Live Alerts (`src/components/shell.tsx`, `src/components/alerts-screen.tsx`):**
   - Global clickable **Active Greenhouse Alert** banner appears at the top of **every screen** whenever any current parameter crosses its safe limit (plus optional Web `Notification` push), listing every active out-of-range value clearly.
   - Tapping the banner opens `/alerts`, which separates **Active Right Now** alerts from the **Historical Outlier Log**.
3. **`M6` Multi-Sensor History with Readable Axes & Units (`src/components/history-screen.tsx`):**
   - **Day (24h)** and **Week (7d)** period selector + **All / Climate / Water** category filter across **7 SVG sensor charts** and an 8-sensor table.
   - Explicit Y-axis min/mid/max tick labels with units (`°C`/`°F`, `%`, `pH`, `mg/L`), X-axis Atyrau timestamps, safe-range captions, outlier markers, and **Min · Avg · Max · Swing Δ** statistics.
4. **`M7` Interactive Settings, Thresholds, Schedule & Units Editor (`src/components/profile-screen.tsx`, `src/data/validation.ts`):**
   - Edit greenhouse name, language, **Metric (`°C`) / Imperial (`°F`)** temperature units (converting values across Dashboard, History, Alerts, and Devices immediately), automation mode, grow-light schedule, and all climate & tank thresholds (`PATCH /api/settings`).
   - Saved thresholds take effect in the **automation rules and alerts immediately** on the same request.
   - Strict client & server validation rejects invalid inputs (such as `-50%` moisture, out-of-bounds temperatures, or `low >= high`) with HTTP `400` and a clear error message—never crashing.
5. **`M8` No-Internet Banner & Automatic Recovery (`src/components/provider.tsx`, `src/components/shell.tsx`):**
   - 4.5-second fetch timeout + `online`/`offline` event listeners display a clear **"No internet connection — showing last synced reading. Reconnecting automatically…"** banner without crashing or disguising old readings as live, and recover automatically when internet returns.

## Run Locally

Double-click `start-app.bat` on Windows, or run:

```bash
npm install
npm run dev
```

Open `http://localhost:4317` (or visit https://greenwater-bay.vercel.app from any device). Run `npm run check` to execute automated tests covering all 8 sensors, `M4` ON/OFF automation rules, `M5` active alerts, `M7` `-50%` threshold rejection, and account isolation.

### Demo Accounts

| Farmer | Email | Password | Greenhouse |
| --- | --- | --- | --- |
| Marina | `marina@aquahydro.app` | `ranchu-tank` | **AquaHydro** (`#1`) — includes 45 °C air, 92% humidity, 27.4 °C water, 5.1 mg/L O₂, and 0.32 mg/L ammonia test spikes |
| Arman | `arman@aquahydro.app` | `north-bed` | **North Bed** (`#2`) — cooler steady readings, 08:00–20:00 light schedule |

## Connect or Update Supabase

Open the **Supabase SQL Editor** and run `supabase/schema.sql` (recreates all 5 tables with fresh 8-day timestamps and `auto_mode`), or add `auto_mode` to an existing Week 4 database with:

```sql
alter table settings add column if not exists auto_mode boolean not null default false;
```

## Week 5 Defense Guide & Spoken Answers

1. **Automatic Mode (`M4`):** Switch `/devices` to **Automatic**. In Supabase `readings`, set the newest row's `moisture` to `20` → **Irrigation turns ON automatically** within 3 seconds (and updates `devices.is_on` in Supabase).
2. **Live Alert (`M5`):** In Supabase `readings`, set the newest row's `air_temp` to `45` → **Active Greenhouse Alert** banner appears immediately (and **Ventilation** also turns ON in Auto mode). Tap the banner to open `/alerts`.
3. **Charts (`M6`):** Open `/history`, switch between **Day (24h)** and **Week (7d)**, and browse Climate & Water charts.
4. **Thresholds & Validation (`M7`):** Open `/settings`. Try saving Soil Moisture Low = `-50` → rejected with a clear validation message. Then raise Soil Moisture Low above current soil % (or lower it below `20%`) → automation updates **Irrigation** immediately. Switch between **Metric (`°C`)** and **Imperial (`°F`)**.
5. **No Internet (`M8`):** Turn off phone Wi-Fi/data → *"No internet connection — showing last synced reading"* appears without crashing; turn internet back on → recovers automatically.

Spoken answers:
- **Where in the code is the automatic rule checked?** `evaluateAutomation()` in `src/data/automation.ts`, called by `applyAutomationIfEnabled()` in `src/data/index.ts` on every `GET /api/greenhouse` poll and `PATCH /api/settings` save.
- **What happens if the user sets a threshold of `−50%`?** `validateSettingsPatch()` in `src/data/validation.ts` rejects values outside `5%–95%` (returning HTTP `400` from `PATCH /api/settings`), shows a clear amber error banner on `/settings`, leaves stored thresholds untouched, and never crashes.
- **How does the app notice the internet is back?** `GreenhouseProvider` (`src/components/provider.tsx`) listens to the browser/WebView `window` `"online"` event (triggering an immediate refresh) and continues its 3-second background poll, clearing `offline` as soon as `/api/greenhouse` responds.
