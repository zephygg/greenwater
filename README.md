# AquaHydro

A mobile-first web and Android app for aquaponics greenhouses: a ranchu tank, plant grow beds, and the pumps, heater, and grow lights between them.

**Live Cloud App:** https://greenwater-bay.vercel.app

Weeks 1–4 of the Smart Greenhouse plan:

| Week | What is ready | Where |
| --- | --- | --- |
| 1 Idea | Name, user, extra feature, modules, roles | `docs/week-1-charter.md` |
| 2 Design | Colors, screens, data picture, stack, four walks | `docs/week-2-design.md` |
| 3 Skeleton & Data | Initial app skeleton & single-greenhouse schema | `week-3` branch |
| **4 Login, Live Dashboard & Control** | **M1–M3 live sync, 8 sensors, statistics, heater thermostat, light schedules, cloud-synced APK & offline recovery** | **`main` branch, `AquaHydro.apk`, & Vercel** |

## Team

| Name | Role |
| --- | --- |
| Aruzhan | Idea, screens, design, and the written plan |
| Arnur | DB, backend |
| Arslan | Frontend, some help with backend |

## What's New in Week 4

1. **Multi-Account Login & Greenhouse Isolation (`M1`):**
   - Email/password login (`POST /api/login`), logout (`POST /api/logout`), clear wrong-password feedback, quick-fill demo pills, and HMAC-SHA256 signed sessions (`HttpOnly` cookies on web + `Bearer` tokens for the Android APK).
   - Two isolated accounts (`Marina` → **AquaHydro `#1`**, `Arman` → **North Bed `#2`**), each reading and controlling only their own greenhouse.
2. **8 Live Sensors & Real-Time Polling (`M2`):**
   - **Climate & Grow Bed (4):** Air temperature (`°C`), Air humidity (`%`), Grow-bed soil moisture (`%`), Canopy light (`klux`).
   - **Ranchu Tank & Water Loop (4):** Tank water temperature (`°C`), Water pH (`pH`), Dissolved oxygen (`mg/L`), Ammonia (`mg/L`).
   - Auto-updates every **3 seconds** from Supabase without page reloads or app restarts.
3. **Agronomic & Aquaponics Statistics (`src/lib/stats.ts`):**
   - **Dashboard:** Live nominal/warning badge, 8-day in-range compliance `%`, active device count, **Vapor Pressure Deficit (VPD, `kPa`)**, **Dew Point (`°C`)**, per-sensor 8-day averages, and an interactive **Air / Water / O₂** chart with **Min · Avg · Max · Swing Δ**.
   - **History:** **Day (24h)** / **Week (7d)** period toggle, **All / Climate / Water** category tabs, 7 SVG sensor charts with Y-axis bounds and **Min · Avg · Max · Swing Δ**, plus a full 8-sensor table.
   - **Care & Alerts:** Meal count, total & average grams, mean feeding interval (`h`), live tank ammonia cross-check, and outlier summary cards.
4. **Interactive Device Control, Heater Thermostat & Light Schedule (`M3`):**
   - Instant on/off switches for all 5 devices (**Irrigation, Ventilation, Grow lights, Water heater, Feeder**) writing `devices.is_on` to Supabase within seconds with `Saved` confirmation.
   - **Water Heater Thermostat:** `16–32 °C` slider and `±0.5 °C` steppers with live tank temperature comparison (`PATCH /api/devices` → `settings.water_temp_target`). Automatically dims/disables when the heater switch is Off.
   - **Grow Light Photoperiod Schedule:** `00:00–23:00` Turn On / Turn Off selectors plus `12h`, `14h`, and `16h` presets (`settings.light_on_hour` / `light_off_hour`), showing live Atyrau schedule status. Automatically dims/disables when grow lights are Off.
5. **Cloud-Connected Android APK & Offline Auto-Recovery:**
   - `AquaHydro.apk` connects directly to `https://greenwater-bay.vercel.app/api/*` over any Wi-Fi or mobile network while keeping **zero Supabase keys** inside the APK or on GitHub.
   - Turning off phone internet displays a clear **"No internet connection — showing last synced reading"** banner without crashing, and reconnects automatically as soon as internet returns.

## Run Locally

Double-click `start-app.bat` on Windows (installs dependencies if needed, starts the server, and opens your browser automatically once `localhost:4317` responds), or run:

```bash
npm install
npm run dev
```

Open `http://localhost:4317` (or visit https://greenwater-bay.vercel.app from any device).

### Demo Accounts

| Farmer | Email | Password | Greenhouse |
| --- | --- | --- | --- |
| Marina | `marina@aquahydro.app` | `ranchu-tank` | **AquaHydro** (`#1`) — includes 45 °C air, 92% humidity, 27.4 °C water, 5.1 mg/L O₂, and 0.32 mg/L ammonia test spikes |
| Arman | `arman@aquahydro.app` | `north-bed` | **North Bed** (`#2`) — cooler steady readings, 08:00–20:00 light schedule, different active switches |

Without Supabase keys locally, the server falls back to the in-memory sample store (`src/data/seed.ts`). Run `npm run check` to verify all 8 sensors, outlier checks, statistical helpers, schedules, and account isolation.

## Connect Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and run `supabase/schema.sql` to create `settings`, `devices`, `readings`, `feedings`, and `users`, enable Row Level Security policies, and seed both greenhouses.
3. Copy the project URL and public `anon` / publishable key into `.env.local` (gitignored):

```bash
SUPABASE_URL=https://YOUR-PROJECT.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SESSION_SECRET=replace-with-random-secret
```

*(Next.js quickstart names `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are also supported automatically.)*

Use only the public anon/publishable key—never the service role key.

## Install or Rebuild the APK

Copy `AquaHydro.apk` to any Android phone or drag it onto an Android emulator. It syncs live with `https://greenwater-bay.vercel.app` (and handles offline mode gracefully).

To rebuild locally with Android SDK 36 installed:

```bash
export ANDROID_HOME="C:/Users/YOUR-USER/AppData/Local/Android/Sdk"
npm run apk
```

## Screens

| Screen | What it shows |
| --- | --- |
| Login (`/`) | Email/password sign-in, wrong-password error message, and one-tap Marina / Arman demo pills. |
| Dashboard (`/monitor`) | 8 live sensors (**Air, Humidity, Soil, Light, Water, Water pH, Oxygen, Ammonia**), compliance %, active switches, VPD, dew point, and an Air / Water / O₂ chart with Min / Avg / Max / Swing Δ. |
| Devices (`/devices`) | 5 live switches, **Water Heater thermostat** (`16–32 °C`), and **Grow Light schedule** (`00:00–23:00` + `12h`/`14h`/`16h` presets), with inactive greyed state when switched Off. |
| History (`/history`) | Day (24h) / Week (7d) filter, All / Climate / Water tabs, 7 SVG charts with Min / Avg / Max / Swing Δ, and an 8-sensor log table. |
| Alerts (`/alerts`) | Outlier summary metrics and cards for every reading outside configured climate and water-loop ranges. |
| Care (`/care`) | Extra feature: "Already fed today" warning, meal/gram/interval statistics, live tank ammonia check, feeding log, and care tips. |
| Settings (`/settings`) | Greenhouse name, locale, units, heater target, light schedule, climate & water-loop thresholds, history span, and active data source. |

## Data Structure

```mermaid
erDiagram
  SETTINGS ||--o{ DEVICES : configures
  SETTINGS ||--o{ READINGS : records
  SETTINGS ||--o{ FEEDINGS : logs
  SETTINGS ||--o{ USERS : owns
  SETTINGS {
    int id
    text greenhouse_name
    text locale
    text units
    numeric air_temp_low
    numeric air_temp_high
    numeric humidity_high
    numeric moisture_low
    numeric water_temp_target
    numeric ph_low
    numeric ph_high
    numeric oxygen_low
    numeric ammonia_high
    int light_on_hour
    int light_off_hour
  }
  DEVICES {
    int greenhouse_id
    text id
    text name
    boolean is_on
    int position
  }
  READINGS {
    bigint id
    int greenhouse_id
    timestamptz recorded_at
    numeric air_temp
    numeric humidity
    numeric moisture
    numeric light
    numeric water_temp
    numeric water_ph
    numeric dissolved_oxygen
    numeric ammonia
  }
  FEEDINGS {
    bigint id
    int greenhouse_id
    timestamptz fed_at
    numeric grams
    text note
  }
  USERS {
    int id
    text email
    text name
    text password_hash
    int greenhouse_id
  }
```

## Where the Code Lives

Screens never talk to Supabase directly.

- `src/data/supabase.ts` — Only file that connects to Supabase (`settings`, `devices`, `readings`, `feedings`, `users`).
- `src/data/index.ts` — Routes `authenticate`, `loadGreenhouse`, `setDevice`, and `setControls` (with input validation) to Supabase or the fallback seed store.
- `src/data/session.ts` — Signs/verifies HMAC-SHA256 session tokens (`HttpOnly` cookie + `Bearer` header) and CORS headers.
- `src/data/ranges.ts` — Flags readings outside climate and water-loop thresholds.
- `src/lib/stats.ts` — Computes `Min`, `Avg`, `Max`, `Swing Δ`, compliance %, VPD, dew point, and feeding intervals.
- `src/app/api/` — `/api/login`, `/api/logout`, `/api/greenhouse`, and `/api/devices` (`POST` toggle + `PATCH` thermostat/schedule).
- `src/components/` — UI screens and `GreenhouseProvider` (3-second live polling + offline detection & auto-recovery).

## Week 4 Defense Guide

1. **Login & Isolation (`M1`):** Enter a wrong password on `/` and show the error. Sign in as **Marina** (`AquaHydro`), then log out and sign in as **Arman** (`North Bed`) to demonstrate isolated readings, schedules, and switches.
2. **Live Dashboard (`M2`):** In Supabase Table Editor → `readings`, edit `air_temp` or `water_temp` on the newest row for `greenhouse_id = 1`—watch `/monitor` update automatically within 3 seconds without restarting.
3. **Device Control, Thermostat & Schedule (`M3`):** Open `/devices`, toggle switches on/off, adjust the **Water Heater** target °C and **Grow Light** schedule, confirm `Saved`, and show `devices.is_on` and `settings` updated in Supabase.
4. **Offline Check (`M8` preview):** Turn off phone Wi-Fi/mobile data to show the *"No internet connection — showing last synced reading"* banner, then turn Wi-Fi back on to show automatic recovery.

Spoken answers:
- **How does the app know a value changed in the database?** `GreenhouseProvider` (`src/components/provider.tsx`) polls `GET /api/greenhouse` every 3 seconds and listens for network `online`/`offline` events.
- **What happens if two users press the same button?** Accounts are isolated by `greenhouse_id`. Within the same greenhouse, the latest `POST /api/devices` write wins in Postgres (`devices.is_on`), and 3-second polling syncs every open client.
- **Where is login checked?** `POST /api/login` (`src/app/api/login/route.ts`) calls `authenticate()` in `src/data/index.ts`, checks the SHA-256 hash against `users` in Supabase, and issues an HMAC-signed session token (`src/data/session.ts`).
