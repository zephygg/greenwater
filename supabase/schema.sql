-- AquaHydro. Two greenhouses, one account each, with climate and water-loop sensors.
-- Run this whole file in the Supabase SQL editor. It replaces the tables.
-- Greenhouse 1 matches src/data/seed.ts: a row every 6 hours for 8 days,
-- with air at 45 °C / water at 27.4 °C / DO at 5.1 mg/L (48h ago), humidity at 92% (72h ago),
-- and ammonia at 0.32 mg/L (24h ago, after the heavier feeding).
-- Greenhouse 2 is North Bed, with steady cooler numbers so a second login is obvious.
-- Passwords are checked in the app. The hashes below are SHA-256 of
-- ranchu-tank (Marina) and north-bed (Arman).

drop table if exists users;
drop table if exists feedings;
drop table if exists readings;
drop table if exists devices;
drop table if exists settings;

create table settings (
  id int primary key check (id in (1, 2)),
  greenhouse_name text not null,
  locale text not null,
  units text not null,
  auto_mode boolean not null default false,
  air_temp_low numeric not null,
  air_temp_high numeric not null,
  humidity_high numeric not null,
  moisture_low numeric not null,
  water_temp_target numeric not null,
  ph_low numeric not null default 6.5,
  ph_high numeric not null default 7.6,
  oxygen_low numeric not null default 5.5,
  ammonia_high numeric not null default 0.25,
  light_on_hour int not null default 7 check (light_on_hour between 0 and 23),
  light_off_hour int not null default 19 check (light_off_hour between 0 and 23)
);

create table devices (
  greenhouse_id int not null references settings (id),
  id text not null,
  name text not null,
  is_on boolean not null,
  position int not null,
  primary key (greenhouse_id, id)
);

create table readings (
  id bigint generated always as identity primary key,
  greenhouse_id int not null references settings (id),
  recorded_at timestamptz not null,
  air_temp numeric not null,
  humidity numeric not null,
  moisture numeric not null,
  light numeric not null,
  water_temp numeric not null default 24,
  water_ph numeric not null default 7.05,
  dissolved_oxygen numeric not null default 7.3,
  ammonia numeric not null default 0.04
);

create index readings_greenhouse_time on readings (greenhouse_id, recorded_at);

create table feedings (
  id bigint generated always as identity primary key,
  greenhouse_id int not null references settings (id),
  fed_at timestamptz not null,
  grams numeric not null,
  note text not null
);

create table users (
  id int primary key,
  email text unique not null,
  name text not null,
  password_hash text not null,
  greenhouse_id int not null references settings (id)
);

alter table settings enable row level security;
alter table devices enable row level security;
alter table readings enable row level security;
alter table feedings enable row level security;
alter table users enable row level security;

create policy "read settings" on settings for select to anon, authenticated using (true);
create policy "update settings" on settings for update to anon, authenticated using (true) with check (true);
create policy "read devices" on devices for select to anon, authenticated using (true);
create policy "update devices" on devices for update to anon, authenticated using (true) with check (true);
create policy "read readings" on readings for select to anon, authenticated using (true);
create policy "read feedings" on feedings for select to anon, authenticated using (true);
create policy "insert feedings" on feedings for insert to anon, authenticated with check (true);
create policy "delete feedings" on feedings for delete to anon, authenticated using (true);
create policy "read users" on users for select to anon, authenticated using (true);

grant select on settings, devices, readings, feedings, users to anon, authenticated;
grant update on settings, devices to anon, authenticated;
grant insert, delete on feedings to anon, authenticated;

insert into settings (
  id, greenhouse_name, locale, units, auto_mode,
  air_temp_low, air_temp_high, humidity_high, moisture_low, water_temp_target,
  ph_low, ph_high, oxygen_low, ammonia_high,
  light_on_hour, light_off_hour
) values
  (1, 'AquaHydro', 'English', 'metric', false, 18, 28, 85, 35, 24, 6.5, 7.6, 5.5, 0.25, 7, 19),
  (2, 'North Bed', 'English', 'metric', false, 16, 26, 80, 40, 22, 6.6, 7.5, 6.0, 0.20, 8, 20);

insert into devices (greenhouse_id, id, name, is_on, position) values
  (1, 'irrigation', 'Irrigation', false, 1),
  (1, 'ventilation', 'Ventilation', true, 2),
  (1, 'lights', 'Grow lights', true, 3),
  (1, 'heater', 'Water heater', false, 4),
  (1, 'feeder', 'Feeder', false, 5),
  (2, 'irrigation', 'Irrigation', true, 1),
  (2, 'ventilation', 'Ventilation', false, 2),
  (2, 'lights', 'Grow lights', false, 3),
  (2, 'heater', 'Water heater', true, 4),
  (2, 'feeder', 'Feeder', false, 5);

insert into readings (
  greenhouse_id, recorded_at,
  air_temp, humidity, moisture, light,
  water_temp, water_ph, dissolved_oxygen, ammonia
)
select
  1,
  now() - make_interval(hours => h),
  case when h = 48 then 45 else round((23 + sin(h / 24.0 * pi() * 2) * 1.4)::numeric, 1) end,
  case when h = 72 then 92 else round(68 + sin(h / 24.0 * pi() * 2) * 4) end,
  round(48 + sin(h / 24.0 * pi()) * 6),
  case
    when extract(hour from (now() - make_interval(hours => h)) at time zone 'Asia/Atyrau') between 7 and 19
    then 8 + extract(hour from (now() - make_interval(hours => h)) at time zone 'Asia/Atyrau') - 7
    else 0
  end,
  case when h = 48 then 27.4 else round((24 + sin(h / 24.0 * pi() * 2) * 0.6)::numeric, 1) end,
  round((7.05 + sin(h / 24.0 * pi() * 2) * 0.14)::numeric, 2),
  case when h = 48 then 5.1 else round((7.3 - sin(h / 24.0 * pi() * 2) * 0.3)::numeric, 1) end,
  case when h = 24 then 0.32 else round((0.04 + greatest(0, sin(h / 24.0 * pi())) * 0.04)::numeric, 2) end
from generate_series(0, 192, 6) as h;

insert into readings (
  greenhouse_id, recorded_at,
  air_temp, humidity, moisture, light,
  water_temp, water_ph, dissolved_oxygen, ammonia
)
select
  2,
  now() - make_interval(hours => h),
  round((21 + sin(h / 24.0 * pi() * 2) * 0.8)::numeric, 1),
  round(60 + sin(h / 24.0 * pi() * 2) * 3),
  round(55 + sin(h / 24.0 * pi()) * 4),
  case
    when extract(hour from (now() - make_interval(hours => h)) at time zone 'Asia/Atyrau') between 7 and 19
    then 6
    else 0
  end,
  round((22 + sin(h / 24.0 * pi() * 2) * 0.4)::numeric, 1),
  round((7.1 + sin(h / 24.0 * pi() * 2) * 0.08)::numeric, 2),
  round((7.8 - sin(h / 24.0 * pi() * 2) * 0.2)::numeric, 1),
  round((0.03 + greatest(0, sin(h / 24.0 * pi() * 2)) * 0.02)::numeric, 2)
from generate_series(0, 192, 6) as h;

insert into feedings (greenhouse_id, fed_at, grams, note) values
  (1, now() - make_interval(hours => 150), 8, 'Morning feed. They finished it.'),
  (1, now() - make_interval(hours => 78), 8, 'Evening feed.'),
  (1, now() - make_interval(hours => 30), 10, 'A little extra. Watch the water.'),
  (1, now() - make_interval(hours => 4), 8, 'Morning feed. They finished it.'),
  (2, now() - make_interval(hours => 100), 6, 'Light feed. The bed is cooler.'),
  (2, now() - make_interval(hours => 28), 6, 'Evening feed.');

insert into users (id, email, name, password_hash, greenhouse_id) values
  (1, 'marina@aquahydro.app', 'Marina', '8ca7207e70c86e966b529132d3ea03240b668b1865ca64390e4a7dc35eef2a0d', 1),
  (2, 'arman@aquahydro.app', 'Arman', 'a19d28c31f5127a9264ee39f74ec79ab729c3087d940828549f54a766d85ada6', 2);
