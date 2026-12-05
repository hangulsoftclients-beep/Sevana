-- Care: when a care team member ended, and appointment details (repeat, cancelled, notes after the visit).
alter table public.care_team add column if not exists end_date date;
alter table public.appointments add column if not exists meta jsonb not null default '{}'::jsonb;
