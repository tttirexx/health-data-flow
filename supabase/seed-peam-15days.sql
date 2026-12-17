-- Everwell: add 15 days of random SIMULATED readings for the live account named "Peam".
-- Not real patient data. Every row is marked source = 'simulated' (care notes start with "Simulated:").
-- Run once in the Supabase SQL Editor. To remove it later, run the block at the bottom.
do $$
declare
  pid uuid; n int; d int; base date := (now() at time zone 'Asia/Bangkok')::date;
  t timestamptz; flare boolean; rx record; s text;
begin
  select count(*) into n from public.profiles where display_name ilike 'peam%' and coalesce(role, 'patient') = 'patient';
  if n <> 1 then raise exception 'Expected exactly one patient account named Peam, found %', n; end if;
  select user_id into pid from public.profiles where display_name ilike 'peam%' and coalesce(role, 'patient') = 'patient';

  for d in 1..15 loop
    flare := d in (6, 7);  -- a back-pain flare a week ago
    -- heart rate (watch) every morning
    t := (base - d) + time '09:40' + (random() * interval '20 min');
    insert into public.chartevents (user_id, charttime, itemid, value, valuenum, valueuom, source, verification, note)
    select pid, t at time zone 'Asia/Bangkok', 220045, v::text, v, 'bpm', 'simulated', 'verified', null
    from (select round(70 + random() * 8 + case when d = 7 then 16 else 0 end) v) x;
    -- pain score every evening
    t := (base - d) + time '20:30' + (random() * interval '15 min');
    insert into public.chartevents (user_id, charttime, itemid, value, valuenum, valueuom, source, verification, note)
    select pid, t at time zone 'Asia/Bangkok', 223791, v::text, v, '/10', 'simulated', 'self', case when flare then 'Back worse after lifting' end
    from (select least(10, greatest(1, round(2 + random() * 2 + case when d = 7 then 4 when d = 6 then 2 else 0 end))) v) x;
    -- blood pressure every other day
    if d % 2 = 1 then
      t := (base - d) + time '10:05' + (random() * interval '10 min');
      insert into public.chartevents (user_id, charttime, itemid, value, valuenum, valueuom, source, verification)
      select pid, t at time zone 'Asia/Bangkok', 220179, v::text, v, 'mmHg', 'simulated', 'verified' from (select round(120 + random() * 12 + case when d = 7 then 14 else 0 end) v) x;
      insert into public.chartevents (user_id, charttime, itemid, value, valuenum, valueuom, source, verification)
      select pid, t at time zone 'Asia/Bangkok', 220180, v::text, v, 'mmHg', 'simulated', 'verified' from (select round(76 + random() * 8 + case when d = 7 then 6 else 0 end) v) x;
    end if;
    -- oxygen every 4 days, weight every 5 days, temperature every 3 days
    if d % 4 = 0 then
      insert into public.chartevents (user_id, charttime, itemid, value, valuenum, valueuom, source, verification)
      select pid, ((base - d) + time '10:10') at time zone 'Asia/Bangkok', 220277, v::text, v, '%', 'simulated', 'verified' from (select round(96 + random() * 3) v) x;
    end if;
    if d % 5 = 0 then
      insert into public.chartevents (user_id, charttime, itemid, value, valuenum, valueuom, source, verification)
      select pid, ((base - d) + time '07:30') at time zone 'Asia/Bangkok', 224639, v::text, v, 'kg', 'simulated', 'verified' from (select round((77.5 + random())::numeric, 1) v) x;
    end if;
    if d % 3 = 0 then
      insert into public.chartevents (user_id, charttime, itemid, value, valuenum, valueuom, source, verification)
      select pid, ((base - d) + time '09:50') at time zone 'Asia/Bangkok', 223762, v::text, v, '°C', 'simulated', 'verified' from (select round((36.4 + random() * 0.5)::numeric, 1) v) x;
    end if;
    -- doses for the medicines already on the account (about 1 in 12 missed)
    for rx in select id, drug, slots from public.prescriptions where user_id = pid and not prn and stoptime is null and starttime <= now() loop
      foreach s in array rx.slots loop
        if s ~ '^\d{2}:\d{2}$' then
          t := ((base - d) + s::time) at time zone 'Asia/Bangkok';
          if random() < 0.08 then
            insert into public.emar (user_id, prescription_id, charttime, scheduletime, medication, event_txt, entered_by) values (pid, rx.id, t, t, rx.drug, 'Not Given', pid);
          else
            insert into public.emar (user_id, prescription_id, charttime, scheduletime, medication, event_txt, entered_by) values (pid, rx.id, t + random() * interval '25 min', t, rx.drug, 'Administered', pid);
          end if;
        end if;
      end loop;
    end loop;
  end loop;

  -- a few care notes
  insert into public.care_logs (user_id, entered_by, time, kind, value, note) values
    (pid, pid, ((base - 7) + time '19:10') at time zone 'Asia/Bangkok', 'backpain', null, 'Simulated: hard to stand up from the chair'),
    (pid, pid, ((base - 6) + time '23:40') at time zone 'Asia/Bangkok', 'night', null, 'Simulated: woke up twice with back pain'),
    (pid, pid, ((base - 4) + time '12:30') at time zone 'Asia/Bangkok', 'eat', null, 'Simulated: normal lunch'),
    (pid, pid, ((base - 2) + time '18:00') at time zone 'Asia/Bangkok', 'other', 'Walked 2 km', 'Simulated: felt fine');

  -- the flare raised an alert, since handled
  insert into public.alerts (user_id, time, severity, title, msg, action, status)
  values (pid, ((base - 7) + time '20:35') at time zone 'Asia/Bangkok', 2, 'Pain is higher than usual',
          'Simulated sample: pain 8/10 and heart rate above your usual.', 'Rest, take paracetamol as prescribed, re-check in 2 hours.', 'resolved');
end $$;

-- To remove the simulated rows later, run:
-- delete from public.chartevents where source = 'simulated';
-- delete from public.care_logs where note like 'Simulated:%';
-- delete from public.alerts where msg like 'Simulated sample:%';
