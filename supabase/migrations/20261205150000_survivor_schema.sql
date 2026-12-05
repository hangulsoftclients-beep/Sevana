-- Sevana: Survivor role schema
-- Safe to run more than once: it creates whatever is missing and keeps existing data.
-- Every table is private to its owner through row level security (RLS).
-- Care partner / loved one sharing rules come in a later migration.

-- Profile: one row per user, created automatically on sign up.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  role text not null default 'survivor' check (role in ('survivor', 'care_partner', 'loved_one', 'collaborator', 'admin')),
  plan text not null default 'foundation' check (plan in ('foundation', 'pathway', 'bridge')),
  onboarded boolean not null default false,
  details jsonb not null default '{}'::jsonb,       -- basics, diagnoses, symptoms, medicines, living, insurance, app prefs
  life_chapters jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  date date not null,
  data jsonb not null default '{}'::jsonb,          -- mood, sleep, energy, medication, notable, notes, custom items
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text not null,
  detail text not null default '',
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now()
);

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  date date not null,
  body text not null default '',
  goal_marks jsonb not null default '{}'::jsonb,    -- { goal_id: 'not-yet' | 'some' | 'done' }
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.timeline_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  kind text not null check (kind in ('health', 'life')),
  type text not null default '',
  title text not null default '',
  start_label text not null default '',
  end_label text,
  ongoing boolean not null default false,
  details text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.care_team (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  name text not null,
  role text not null default '',
  start_date date,
  past boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text not null,
  provider text not null default '',
  starts_at timestamptz,
  location text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.seva_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  sender text not null check (sender in ('me', 'seva')),
  body text not null,
  created_at timestamptz not null default now()
);

-- If a table already existed with fewer columns (an earlier run or a starter template), add what is missing.
alter table public.seva_messages add column if not exists chat_id text;
alter table public.profiles
  add column if not exists name text not null default '',
  add column if not exists role text not null default 'survivor',
  add column if not exists plan text not null default 'foundation',
  add column if not exists onboarded boolean not null default false,
  add column if not exists details jsonb not null default '{}'::jsonb,
  add column if not exists life_chapters jsonb not null default '{}'::jsonb,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

alter table public.checkins
  add column if not exists data jsonb not null default '{}'::jsonb,
  add column if not exists updated_at timestamptz not null default now();
alter table public.journal_entries
  add column if not exists goal_marks jsonb not null default '{}'::jsonb,
  add column if not exists updated_at timestamptz not null default now();

-- One check-in per user per day (the app saves check-ins by user and date).
create unique index if not exists checkins_user_id_date_key on public.checkins (user_id, date);

-- Indexes for the per-user lookups the app makes.
create index if not exists checkins_user_date_idx on public.checkins (user_id, date desc);
create index if not exists goals_user_idx on public.goals (user_id);
create index if not exists journal_entries_user_date_idx on public.journal_entries (user_id, date desc);
create index if not exists timeline_events_user_idx on public.timeline_events (user_id);
create index if not exists care_team_user_idx on public.care_team (user_id);
create index if not exists appointments_user_idx on public.appointments (user_id);
create index if not exists seva_messages_user_idx on public.seva_messages (user_id, created_at);

-- Row level security: users can only see and change their own rows.
alter table public.profiles enable row level security;
drop policy if exists "Own profile: read" on public.profiles;
drop policy if exists "Own profile: update" on public.profiles;
create policy "Own profile: read" on public.profiles for select using (id = auth.uid());
create policy "Own profile: update" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['checkins', 'goals', 'journal_entries', 'timeline_events', 'care_team', 'appointments', 'seva_messages'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "Own rows: read" on public.%I', t);
    execute format('drop policy if exists "Own rows: insert" on public.%I', t);
    execute format('drop policy if exists "Own rows: update" on public.%I', t);
    execute format('drop policy if exists "Own rows: delete" on public.%I', t);
    execute format('create policy "Own rows: read" on public.%I for select using (user_id = auth.uid())', t);
    execute format('create policy "Own rows: insert" on public.%I for insert with check (user_id = auth.uid())', t);
    execute format('create policy "Own rows: update" on public.%I for update using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('create policy "Own rows: delete" on public.%I for delete using (user_id = auth.uid())', t);
  end loop;
end $$;

-- Table permissions for signed-in users. Newer Supabase projects don't grant these automatically.
-- Row level security above still limits every user to their own rows.
grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on
  public.checkins, public.goals, public.journal_entries, public.timeline_events,
  public.care_team, public.appointments, public.seva_messages
  to authenticated;

-- Role can't be changed from the app.
-- TEMPORARY: plan can be changed from the app until billing exists.
-- When billing is added, remove "plan" from this list so only the server can set it.
revoke update on public.profiles from anon, authenticated;
grant update (name, plan, onboarded, details, life_chapters) on public.profiles to authenticated;

-- Create the profile row when someone signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Profiles for anyone who signed up before this script ran.
insert into public.profiles (id, name)
select u.id, coalesce(u.raw_user_meta_data ->> 'name', '') from auth.users u
on conflict (id) do nothing;

-- Keep updated_at fresh.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch on public.profiles;
drop trigger if exists checkins_touch on public.checkins;
drop trigger if exists journal_touch on public.journal_entries;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger checkins_touch before update on public.checkins for each row execute function public.touch_updated_at();
create trigger journal_touch before update on public.journal_entries for each row execute function public.touch_updated_at();
