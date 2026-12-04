# AquaHydro

A phone app for aquaponics greenhouses: a ranchu tank, grow beds, and the pumps and switches between them.

Weeks 1–4 of the Smart Greenhouse plan:

| Week | What is ready | Where |
| --- | --- | --- |
| 1 Idea | Name, user, extra feature, modules, roles | `docs/week-1-charter.md` |
| 2 Design | Colors, screens, data picture, stack, four walks | `docs/week-2-design.md` |
| 3 Skeleton & Data | All screens open, 8 sensors, 8-day history, separate data layer | `src/data/`, `supabase/schema.sql`, `AquaHydro.apk` |
| 4 Login, Live Dashboard & Control | Multi-account login/logout, 3s live polling, 8 sensors + statistics, interactive device switches | `src/app/api/`, `src/components/`, `src/lib/stats.ts` |

## Team

| Name | Role |
| --- | --- |
| Aruzhan | Idea, screens, design, and the written plan |
| Arnur | DB, backend |
| Arslan | Frontend, some help with backend |

## Run it

```bash
npm install
npm run dev
```

Open `http://localhost:4317` on your phone or in a narrow browser window.

### Sample accounts

| Farmer | Email | Password | Greenhouse |
| --- | --- | --- | --- |
| Marina | `marina@aquahydro.app` | `ranchu-tank` | **AquaHydro** (`#1`) — includes 45 °C air, 92% humidity, 27.4 °C water, 5.1 mg/L O₂, and 0.32 mg/L ammonia test spikes |
| Arman | `arman@aquahydro.app` | `north-bed` | **North Bed** (`#2`) — cooler steady readings, different device switches |

Without Supabase keys, the app uses the in-memory sample store built from `src/data/seed.ts`. Run `npm run check` to verify all 8 sensors, outlier rules, statistical calculations, and account isolation.

## Connect Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and run `supabase/schema.sql`. That creates the five tables (`settings`, `devices`, `readings`, `feedings`, `users`), RLS policies, and sample data for both greenhouses.
3. In **Project Settings → API**, copy the project URL and public `anon` / publishable key.
4. Put them in `.env.local` (gitignored):

```bash
SUPABASE_URL=https://YOUR-PROJECT.supabase.co
SUPABASE_ANON_KEY=your-anon-key
```

*(Next.js quickstart variable names `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are also recognized automatically.)*

5. Restart `npm run dev`. The dashboard polls `/api/greenhouse` every 3 seconds, so editing a value in the Supabase Table Editor updates the screen without restarting or refreshing.

Use only the public anon/publishable key. This project never uses the service role key.

## Install or Rebuild the APK

`AquaHydro.apk` sits in the project root with the sample greenhouses packed inside so it opens offline on any Android phone or emulator.

Rebuild it with the Android SDK installed and `ANDROID_HOME` set:

```bash
npm run apk
```

## Screens & Statistics

| Screen | What it shows |
| --- | --- |
| Login (`/`) | Email/password login, error message on wrong password, quick-fill demo pills. |
| Dashboard (`/monitor`) | 8 live sensors (**Air, Humidity, Soil, Light, Water temp, Water pH, Dissolved O₂, Ammonia**), 8-day compliance %, active device count, VPD & dew point, and an interactive Air / Water / O₂ chart with Min / Avg / Max / Swing Δ stats. |
| Devices (`/devices`) | 5 switches (Irrigation, Ventilation, Grow lights, Water heater, Feeder) writing `is_on` to Supabase within seconds and showing `Saved` confirmation. |
| History (`/history`) | Day (24h) vs. Week (7d) filter, Climate / Water sensor tabs, 7 SVG charts with Min / Avg / Max / Swing Δ statistics, and an 8-sensor log table. |
| Alerts (`/alerts`) | Outlier summary metrics and cards for every reading outside the configured climate and water-loop ranges. |
| Care (`/care`) | Extra feature: "Already fed today" warning, meal count/grams/interval statistics, live tank ammonia check, feeding log, and bench care notes. |
| Settings (`/settings`) | Greenhouse name, locale, units, climate & water-loop safe thresholds, history span, and active data source. |

## Data structure

Two isolated greenhouses (`greenhouse_id` 1 and 2), one farmer account each. History is stored in `readings` ordered by `recorded_at`; the newest row is the current dashboard state.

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

## Where the code lives

Screens never talk to Supabase directly.

- `src/data/supabase.ts` — Only file that connects to Supabase (`settings`, `devices`, `readings`, `feedings`, `users`).
- `src/data/index.ts` — Routes `authenticate`, `loadGreenhouse`, and `setDevice` to Supabase when configured or in-memory seed data otherwise.
- `src/data/session.ts` — Signs and verifies the `HttpOnly` HMAC session cookie (`aquahydro`).
- `src/data/ranges.ts` — Evaluates climate and water-loop thresholds to flag outliers.
- `src/lib/stats.ts` — Computes `Min`, `Avg`, `Max`, `Swing Δ`, compliance %, VPD, dew point, and feeding intervals.
- `src/app/api/` — `/api/login`, `/api/logout`, `/api/greenhouse`, and `/api/devices`.
- `src/components/` — UI screens and `GreenhouseProvider` (3-second live polling).

## Defense Guide (Weeks 3 & 4)

1. **Login & Account Isolation (M1):** Try a wrong password on `/` and show the error. Sign in as **Marina** (`AquaHydro`), then log out and sign in as **Arman** (`North Bed`) to show separate sensor values and switches.
2. **Live Dashboard & Sensors (M2):** Open Supabase Table Editor → `readings`, edit `air_temp` or `water_temp` on the newest row for `greenhouse_id = 1`, and watch `/monitor` update automatically within 3 seconds.
3. **Device Control (M3):** Open `/devices`, toggle Irrigation or Ventilation, see the `Saved` badge, and show `devices.is_on` updated in the Supabase Table Editor.
4. **History, Alerts & Care:** Open `/history` (switch Day/Week and Climate/Water tabs), `/alerts` (show the 45 °C air, 92% humidity, and tank water outliers), and `/care` (show feeding statistics and ammonia check).
5. **Code & Keys:** Show `src/data/supabase.ts` for the data layer and `.env.local` (gitignored) for keys.

Spoken answers:
- **Where is login checked?** `POST /api/login` calls `authenticate()` in `src/data/index.ts`, verifies the SHA-256 hash against `users` in `src/data/supabase.ts`, and sets an HMAC-signed `HttpOnly` cookie (`src/data/session.ts`) carrying `greenhouseId`.
- **How does the app know a value changed in the database?** `GreenhouseProvider` (`src/components/provider.tsx`) polls `GET /api/greenhouse` every 3 seconds while signed in.
- **What happens if two users press the same button?** Each account only writes its own `greenhouse_id`. If two sessions share an account, the latest `POST /api/devices` update wins in Postgres (`devices.is_on`), and polling syncs both screens within 3 seconds.
