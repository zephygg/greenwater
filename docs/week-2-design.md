# AquaHydro — design

Week 2 of the Smart Greenhouse plan, updated to reflect the full 8-sensor aquaponics data picture. This file is the style, the screen list, the data picture, and the tool choice. The clickable walkthrough is the app itself: every screen below opens from the phone navigation.

## Style

The user glances at a phone in a greenhouse and in a dim shed. The screen is dark, the numbers are large, and a warning is amber so it stands out from the plants and the water.

The logo is a small greenhouse frame with a water line and two fish. It is the mark on the login screen and in the side bar.

| Role | Color | Where |
| --- | --- | --- |
| Night green | `#0e1712` | Background |
| Card | `#16221b` | Panels |
| Mist | `#eaf2ed` | Text |
| Water | `#4fb3a9` | Buttons and primary chart lines |
| Leaf | `#9ed968` | Brand mark, nominal badges, plant & pH accents |
| Amber | `#e8a33d` | Anything outside the safe range |

Space Grotesk is the face for the name and the big numbers. Inter is the face for notes. The same colors and the same two faces are on every screen.

## Screens

| Screen | How you open it | What the farmer sees |
| --- | --- | --- |
| Login | The first screen (`/`) | Email & password sign-in for Marina (`AquaHydro`) or Arman (`North Bed`), with wrong-password feedback. |
| Dashboard | Home (`/monitor`) | 8 sensors split into **Climate & Grow Bed** (`Air`, `Humidity`, `Soil`, `Light`) and **Ranchu Tank & Water Loop** (`Water`, `Water pH`, `Oxygen`, `Ammonia`), plus VPD, dew point, compliance %, and an 8-day trend chart with Min/Avg/Max/Swing stats. |
| Devices | Devices (`/devices`) | Five interactive switches (`Irrigation`, `Ventilation`, `Grow lights`, `Water heater`, `Feeder`) with active count and instant database sync. |
| History | **History** on the dashboard (`/history`) | Day (24h) or Week (7d) filter, Climate / Water tabs, 7 sensor charts with Min/Avg/Max/Swing statistics, and an 8-sensor table. |
| Alerts | Alerts (`/alerts`) | Outlier summary metrics and cards for readings outside safe ranges (including 45 °C air, 92% humidity, warm water, low O₂, and high ammonia). |
| Care | Care (`/care`) | Extra feature: whether the fish were fed today, meal & gram statistics, live tank ammonia check, feeding log, and care tips. |
| Settings | Settings (`/settings`) | Greenhouse name, language, units, climate and water-loop thresholds, history span, and active data source. |

## Data

Each farmer account owns one greenhouse (`greenhouse_id`). History is every row in `readings` for that greenhouse, ordered by `recorded_at`; the newest row is what the dashboard shows now.

```mermaid
flowchart LR
  screens["Screens (Provider)"] --> login["POST /api/login"]
  screens --> read["GET /api/greenhouse"]
  screens --> write["POST /api/devices"]
  login --> db["Supabase (src/data/supabase.ts)"]
  read --> db
  write --> db
  db --> users["users"]
  db --> settings["settings"]
  db --> devices["devices"]
  db --> readings["readings (8 sensors)"]
  db --> feedings["feedings"]
```

| Table | What it holds |
| --- | --- |
| `users` | Account email, farmer name, SHA-256 password hash, and `greenhouse_id` |
| `settings` | One row per greenhouse: name, locale, units, air/humidity/soil thresholds, and water-loop targets (`water_temp_target`, `ph_low`, `ph_high`, `oxygen_low`, `ammonia_high`) |
| `devices` | One row per switch (`greenhouse_id`, `id`, `name`, `is_on`, `position`) |
| `readings` | One row per sample: `air_temp`, `humidity`, `moisture`, `light`, `water_temp`, `water_ph`, `dissolved_oxygen`, `ammonia`, and `recorded_at` |
| `feedings` | One row per meal: `fed_at`, `grams`, and `note` |

Screens never talk to Supabase directly. Only `src/data/supabase.ts` connects using keys stored in `.env.local`.

### When the farmer presses Water (Irrigation)

1. The farmer presses **Irrigation** on Devices.
2. The screen sends `POST /api/devices` with `{ id: "irrigation", on: true }`.
3. The server checks the signed session cookie, updates `devices.is_on` for that `greenhouse_id` in Supabase, and reloads the greenhouse rows.
4. The screen displays **On** and confirms **Saved**.

## Stack

- **Next.js, React, and TypeScript.** Phone screens and server API routes live in one codebase, and static export packs into `AquaHydro.apk` via Capacitor.
- **Supabase.** Postgres tables with Row Level Security and a Table Editor ideal for live classroom defenses.
- **Tailwind CSS.** Shared design tokens keep dark greenhouse contrast and typography consistent across every screen.

## Four walks

1. **Check the greenhouse.** Sign in as Marina (`marina@aquahydro.app` / `ranchu-tank`). Review the 8 climate and tank sensors, VPD/compliance stats, and the last update time.
2. **Switch the water.** Open Devices. Toggle **Irrigation** on and off, see **Saved**, and verify `devices.is_on` in Supabase.
3. **See a bad day.** Open Alerts. Inspect the 45 °C heat event (along with tank water warming and oxygen dip) and the 92% humidity outlier.
4. **Care, then the week.** Open Care to check today's feeding status, feeding stats, and tank ammonia. Return to Home, press **History**, and switch between **Day (24h)** and **Week (7d)** across Climate and Water charts.
