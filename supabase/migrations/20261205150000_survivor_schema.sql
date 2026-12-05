-- Sevana: Survivor role schema
-- Every table is private to its owner through row level security (RLS).
-- Care partner / loved one sharing rules come in a later migration.

-- Profile: one row per user, created automatically on sign up.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  role text not null default 'survivor' check (role in ('survivor', 'care_partner', 'loved_one', 'collaborator', 'admin')),
  plan text not null default 'foundation' check (plan in ('foundation', 'pathway', 'bridge')),
  onboarded boolean not null default false,
  details jsonb not null default '{}'::jsonb,       -- basics, diagnoses, symptoms, medicines, living, insurance
  life_chapters jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  date date not null,
  data jsonb not null default '{}'::jsonb,          -- mood, sleep, energy, medication, notable, notes
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, date)
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text not null,
  detail text not null default '',
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now()
);

create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  date date not null,
  body text not null default '',
  goal_marks jsonb not null default '{}'::jsonb,    -- { goal_id: 'not-yet' | 'some' | 'done' }
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.timeline_events (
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

create table public.care_team (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  name text not null,
  role text not null default '',
  start_date date,
  past boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text not null,
  provider text not null default '',
  starts_at timestamptz,
  location text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table public.seva_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  sender text not null check (sender in ('me', 'seva')),
  body text not null,
  created_at timestamptz not null default now()
);

-- Indexes for the per-user lookups the app makes.
create index on public.checkins (user_id, date desc);
create index on public.goals (user_id);
create index on public.journal_entries (user_id, date desc);
create index on public.timeline_events (user_id);
create index on public.care_team (user_id);
create index on public.appointments (user_id);
create index on public.seva_messages (user_id, created_at);

-- Row level security: users can only see and change their own rows.
alter table public.profiles enable row level security;
create policy "Own profile: read" on public.profiles for select using (id = auth.uid());
create policy "Own profile: update" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['checkins', 'goals', 'journal_entries', 'timeline_events', 'care_team', 'appointments', 'seva_messages'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "Own rows: read" on public.%I for select using (user_id = auth.uid())', t);
    execute format('create policy "Own rows: insert" on public.%I for insert with check (user_id = auth.uid())', t);
    execute format('create policy "Own rows: update" on public.%I for update using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('create policy "Own rows: delete" on public.%I for delete using (user_id = auth.uid())', t);
  end loop;
end $$;

-- Role can't be changed from the app.
-- TEMPORARY: plan can be changed from the app until billing exists.
-- When billing is added, remove "plan" from this list so only the server can set it.
revoke update on public.profiles from anon, authenticated;
grant update (name, plan, onboarded, details, life_chapters) on public.profiles to authenticated;

-- Create the profile row when someone signs up.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep updated_at fresh.
create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger checkins_touch before update on public.checkins for each row execute function public.touch_updated_at();
create trigger journal_touch before update on public.journal_entries for each row execute function public.touch_updated_at();
