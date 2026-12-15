-- Everwell / The Health Data Flow: real accounts (run once in Supabase → SQL Editor → New query → Run).
-- Tables keep MIMIC-IV v3.1 names where one exists (chartevents, prescriptions, emar, audit_view_logs).
-- Row Level Security: every row belongs to one signed-in user, who alone can read or change it.

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  subject_id bigint generated always as identity (start with 20000001) unique,
  display_name text check (char_length(display_name) <= 80),
  birth_year int check (birth_year between 1900 and 2100),
  sex text check (sex in ('M','F','X')),
  conditions text check (char_length(conditions) <= 500),
  allergies text check (char_length(allergies) <= 300),
  emergency_name text check (char_length(emergency_name) <= 80),
  emergency_phone text check (char_length(emergency_phone) <= 30),
  line_link text check (line_link ~ '^U[0-9a-f]{32}[.][0-9a-f]{16}$'),
  line_alerts boolean not null default false,
  lang text not null default 'en' check (lang in ('en','th','ja')),
  consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.chartevents (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  charttime timestamptz not null,
  storetime timestamptz not null default now(),
  itemid int not null,
  value text,
  valuenum numeric not null,
  valueuom text,
  source text,
  verification text check (verification in ('verified','unverified','self','rejected')),
  note text check (char_length(note) <= 500)
);
create index if not exists chartevents_user_time on public.chartevents (user_id, charttime desc);

create table if not exists public.prescriptions (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  drug text not null check (char_length(drug) <= 120),
  dose_val_rx text check (char_length(dose_val_rx) <= 30),
  dose_unit_rx text check (char_length(dose_unit_rx) <= 30),
  slots text[] not null default '{}',
  prn boolean not null default false,
  plain text check (char_length(plain) <= 300),
  starttime timestamptz not null default now(),
  stoptime timestamptz
);

create table if not exists public.emar (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  prescription_id bigint references public.prescriptions(id) on delete cascade,
  charttime timestamptz not null default now(),
  scheduletime timestamptz,
  medication text,
  event_txt text not null check (event_txt in ('Administered','Not Given'))
);

create table if not exists public.alerts (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  time timestamptz not null default now(),
  severity int not null check (severity between 0 and 3),
  title text, msg text, action text,
  items jsonb,
  status text not null default 'active' check (status in ('active','resolved')),
  line_sent boolean not null default false
);

create table if not exists public.audit_view_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  viewer_id uuid not null default auth.uid(),
  timestamp timestamptz not null default now(),
  section_viewed text,
  action text
);

do $$
declare t text;
begin
  foreach t in array array['profiles','chartevents','prescriptions','emar','alerts','audit_view_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists own_rows on public.%I', t);
    execute format('create policy own_rows on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;
-- the audit log is append-only for its owner
drop policy if exists own_rows on public.audit_view_logs;
drop policy if exists audit_read on public.audit_view_logs;
drop policy if exists audit_add on public.audit_view_logs;
create policy audit_read on public.audit_view_logs for select to authenticated using (user_id = auth.uid());
create policy audit_add on public.audit_view_logs for insert to authenticated with check (user_id = auth.uid() and viewer_id = auth.uid());
