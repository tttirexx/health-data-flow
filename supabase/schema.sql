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

-- ============ Roles and sharing (added 17 Dec 2026; safe to run again) ============
-- Every account has one role. A patient decides who may read their record and can switch each person on or off.
alter table public.profiles add column if not exists role text not null default 'patient';
do $$ begin
  alter table public.profiles add constraint profiles_role_check check (role in ('patient','caregiver','doctor'));
exception when duplicate_object then null; end $$;

create table if not exists public.care_team (
  id bigint generated always as identity primary key,
  patient_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  viewer_id uuid not null references auth.users(id) on delete cascade,
  viewer_role text not null check (viewer_role in ('caregiver','doctor')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (patient_id, viewer_id)
);
alter table public.care_team enable row level security;
drop policy if exists team_patient_read on public.care_team;
drop policy if exists team_patient_update on public.care_team;
drop policy if exists team_patient_delete on public.care_team;
drop policy if exists team_viewer_read on public.care_team;
create policy team_patient_read on public.care_team for select to authenticated using (patient_id = auth.uid());
create policy team_patient_update on public.care_team for update to authenticated using (patient_id = auth.uid()) with check (patient_id = auth.uid());
create policy team_patient_delete on public.care_team for delete to authenticated using (patient_id = auth.uid());
create policy team_viewer_read on public.care_team for select to authenticated using (viewer_id = auth.uid());
-- people are added only through grant_access(); the patient may only switch "active" on or off
revoke insert, update on public.care_team from authenticated, anon;
grant select, delete on public.care_team to authenticated;
grant update (active, updated_at) on public.care_team to authenticated;

-- true when the signed-in person currently has access to this patient's record
create or replace function public.has_access(p_patient uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.care_team where patient_id = p_patient and viewer_id = auth.uid() and active);
$$;

do $$
declare t text;
begin
  foreach t in array array['chartevents','prescriptions','emar','alerts'] loop
    execute format('drop policy if exists team_read on public.%I', t);
    execute format('create policy team_read on public.%I for select to authenticated using (public.has_access(user_id))', t);
  end loop;
end $$;
-- viewers write a line to the patient's access log for every section they open
drop policy if exists audit_add on public.audit_view_logs;
create policy audit_add on public.audit_view_logs for insert to authenticated
  with check (viewer_id = auth.uid() and (user_id = auth.uid() or public.has_access(user_id)));

-- patient adds a caregiver or doctor by the email they signed up with
create or replace function public.grant_access(p_email text, p_role text) returns bigint
language plpgsql security definer set search_path = public, auth as $$
declare v uuid; r text; new_id bigint;
begin
  if auth.uid() is null then raise exception 'Please sign in again.'; end if;
  if p_role not in ('caregiver','doctor') then raise exception 'Choose caregiver or doctor.'; end if;
  if coalesce((select role from public.profiles where user_id = auth.uid()), 'patient') <> 'patient' then raise exception 'Only patient accounts can share their record.'; end if;
  select u.id into v from auth.users u where lower(u.email) = lower(trim(p_email)) limit 1;
  if v is null then raise exception 'No Everwell account uses that email yet. Ask them to sign up first.'; end if;
  if v = auth.uid() then raise exception 'That is your own account.'; end if;
  select role into r from public.profiles where user_id = v;
  if coalesce(r, '') <> p_role then raise exception 'That account is not registered as a %.', p_role; end if;
  insert into public.care_team (patient_id, viewer_id, viewer_role, active) values (auth.uid(), v, p_role, true)
    on conflict (patient_id, viewer_id) do update set viewer_role = excluded.viewer_role, active = true, updated_at = now()
    returning id into new_id;
  insert into public.audit_view_logs (user_id, viewer_id, section_viewed, action) values (auth.uid(), auth.uid(), 'Sharing', 'grant ' || p_role);
  return new_id;
end $$;

-- the patient's list of people (names and emails of only those people)
create or replace function public.my_team()
returns table (id bigint, viewer_id uuid, viewer_role text, active boolean, display_name text, email text, updated_at timestamptz)
language sql stable security definer set search_path = public, auth as $$
  select ct.id, ct.viewer_id, ct.viewer_role, ct.active, p.display_name, u.email::text, ct.updated_at
  from public.care_team ct join auth.users u on u.id = ct.viewer_id left join public.profiles p on p.user_id = ct.viewer_id
  where ct.patient_id = auth.uid() order by ct.viewer_role, p.display_name;
$$;

-- a caregiver's or doctor's list of patients who currently share with them (no LINE or account details)
create or replace function public.patient_list()
returns table (user_id uuid, subject_id bigint, display_name text, birth_year int, sex text, conditions text, allergies text, emergency_name text, emergency_phone text, viewer_role text)
language sql stable security definer set search_path = public as $$
  select p.user_id, p.subject_id, p.display_name, p.birth_year, p.sex, p.conditions, p.allergies, p.emergency_name, p.emergency_phone, ct.viewer_role
  from public.care_team ct join public.profiles p on p.user_id = ct.patient_id
  where ct.viewer_id = auth.uid() and ct.active order by p.display_name;
$$;

-- names for the patient's access log
create or replace function public.viewer_names()
returns table (viewer_id uuid, display_name text, viewer_role text)
language sql stable security definer set search_path = public as $$
  select ct.viewer_id, p.display_name, ct.viewer_role from public.care_team ct left join public.profiles p on p.user_id = ct.viewer_id where ct.patient_id = auth.uid();
$$;

revoke all on function public.has_access(uuid), public.grant_access(text, text), public.my_team(), public.patient_list(), public.viewer_names() from public, anon;
grant execute on function public.has_access(uuid), public.grant_access(text, text), public.my_team(), public.patient_list(), public.viewer_names() to authenticated;

-- ============ Table privileges (added 17 Dec 2026; safe to run again) ============
-- Newer Supabase projects no longer grant table access to signed-in users automatically.
-- Row Level Security above still decides which rows each person sees.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.chartevents, public.prescriptions, public.emar, public.alerts to authenticated;
grant select, insert on public.audit_view_logs to authenticated;
grant select, delete on public.care_team to authenticated;
grant update (active, updated_at) on public.care_team to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- ============ Caregivers can add logs (added 17 Dec 2026; safe to run again) ============
-- An active caregiver may add readings, medicine doses, care notes and alerts to the patient's record.
-- They cannot delete anything or change medicines. Doctors stay read-only. Each row records who entered it.
create or replace function public.can_care(p_patient uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.care_team where patient_id = p_patient and viewer_id = auth.uid() and active and viewer_role = 'caregiver');
$$;
revoke all on function public.can_care(uuid) from public, anon;
grant execute on function public.can_care(uuid) to authenticated;

alter table public.chartevents add column if not exists entered_by uuid default auth.uid();
alter table public.emar add column if not exists entered_by uuid default auth.uid();

create table if not exists public.care_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  entered_by uuid not null default auth.uid(),
  time timestamptz not null default now(),
  kind text not null check (char_length(kind) <= 30),
  value text check (char_length(value) <= 80),
  note text check (char_length(note) <= 500)
);
create index if not exists care_logs_user_time on public.care_logs (user_id, time desc);
alter table public.care_logs enable row level security;
drop policy if exists own_rows on public.care_logs;
drop policy if exists team_read on public.care_logs;
create policy own_rows on public.care_logs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy team_read on public.care_logs for select to authenticated using (public.has_access(user_id));
grant select, insert, update, delete on public.care_logs to authenticated;

do $$
declare t text;
begin
  foreach t in array array['chartevents','emar','alerts','care_logs'] loop
    execute format('drop policy if exists care_add on public.%I', t);
    execute format('create policy care_add on public.%I for insert to authenticated with check (public.can_care(user_id))', t);
  end loop;
end $$;
drop policy if exists care_update on public.alerts;
create policy care_update on public.alerts for update to authenticated using (public.can_care(user_id)) with check (public.can_care(user_id));
grant usage, select on all sequences in schema public to authenticated;

-- ============ LINE alerts for caregivers (added 17 Dec 2026; safe to run again) ============
-- Who should get an alert on LINE: the patient and every active caregiver who linked LINE.
-- Only the patient or one of their active caregivers may ask, and only for that patient's alerts.
-- Doctors are not included. Used by /api/line-me with the caller's own sign-in.
create or replace function public.alert_line_targets(p_alert bigint)
returns table (viewer_id uuid, line_link text, lang text, line_alerts boolean, patient_name text, is_self boolean, is_patient boolean)
language sql stable security definer set search_path = public as $$
  with a as (select al.user_id from public.alerts al where al.id = p_alert and (al.user_id = auth.uid() or public.can_care(al.user_id)))
  select pr.user_id, pr.line_link, pr.lang, pr.line_alerts,
         (select pp.display_name from public.profiles pp where pp.user_id = a.user_id),
         pr.user_id = auth.uid(), pr.user_id = a.user_id
  from a join public.profiles pr
    on pr.user_id = a.user_id
    or pr.user_id in (select ct.viewer_id from public.care_team ct where ct.patient_id = a.user_id and ct.active and ct.viewer_role = 'caregiver')
  where pr.line_link is not null;
$$;
revoke all on function public.alert_line_targets(bigint) from public, anon;
grant execute on function public.alert_line_targets(bigint) to authenticated;

-- ============ Doctors can add medicines (added 18 Dec 2026; safe to run again) ============
-- A doctor the patient has switched on may add a medicine to the patient's list and stop one.
-- They cannot delete medicines. Each medicine records who added it.
create or replace function public.can_prescribe(p_patient uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.care_team where patient_id = p_patient and viewer_id = auth.uid() and active and viewer_role = 'doctor');
$$;
revoke all on function public.can_prescribe(uuid) from public, anon;
grant execute on function public.can_prescribe(uuid) to authenticated;

alter table public.prescriptions add column if not exists prescribed_by uuid default auth.uid();

drop policy if exists doctor_add on public.prescriptions;
create policy doctor_add on public.prescriptions for insert to authenticated with check (public.can_prescribe(user_id));
drop policy if exists doctor_update on public.prescriptions;
create policy doctor_update on public.prescriptions for update to authenticated using (public.can_prescribe(user_id)) with check (public.can_prescribe(user_id));
