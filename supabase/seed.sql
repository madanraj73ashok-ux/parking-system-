-- ============================================================================
-- Parksmart Seed Script
-- Seeds: 1 Admin, 1 Guard, 5 Students, 20 Numbered Slots, Default Settings,
--        Sample Today/Tomorrow Bookings, 1 Open Report, 1 Warning
-- Run AFTER 0001_parksmart_schema.sql in Supabase SQL Editor.
-- ============================================================================

-- 1. Default Settings
insert into public.settings (id, total_slots, no_show_release_time, booking_open_hour, campus_name)
values (1, 20, '09:30', 0, 'Northgate Engineering College')
on conflict (id) do update set
  total_slots = excluded.total_slots,
  no_show_release_time = excluded.no_show_release_time;

-- 2. 20 Individually Numbered Slots (B-01 to B-20)
insert into public.slots (id, slot_number, label, zone, is_active)
select
  n,
  n,
  'B-' || lpad(n::text, 2, '0'),
  case when n <= 10 then 'North Shade' else 'Central Bay' end,
  true
from generate_series(1, 20) as n
on conflict (id) do update set is_active = true;

-- 3. Demo Auth Users + Profiles (1 Admin, 1 Guard, 5 Students)
-- Student ID login convention maps student_id -> <lowercase_id>@parksmart.edu
do $$
declare
  v_admin_id uuid := '10000000-0000-0000-0000-000000000001';
  v_guard_id uuid := '10000000-0000-0000-0000-000000000002';
  v_stu1_id  uuid := '10000000-0000-0000-0000-000000000011';
  v_stu2_id  uuid := '10000000-0000-0000-0000-000000000012';
  v_stu3_id  uuid := '10000000-0000-0000-0000-000000000013';
  v_stu4_id  uuid := '10000000-0000-0000-0000-000000000014';
  v_stu5_id  uuid := '10000000-0000-0000-0000-000000000015';
  v_booking_today_3 uuid;
begin
  -- Insert auth users if missing (passwords: admin123 / guard123 / student123)
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  values
    (v_admin_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'adm-001@parksmart.edu', crypt('admin123', gen_salt('bf')), now(), now(), now()),
    (v_guard_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'grd-001@parksmart.edu', crypt('guard123', gen_salt('bf')), now(), now(), now()),
    (v_stu1_id,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'stu-2026-001@parksmart.edu', crypt('student123', gen_salt('bf')), now(), now(), now()),
    (v_stu2_id,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'stu-2026-002@parksmart.edu', crypt('student123', gen_salt('bf')), now(), now(), now()),
    (v_stu3_id,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'stu-2026-003@parksmart.edu', crypt('student123', gen_salt('bf')), now(), now(), now()),
    (v_stu4_id,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'stu-2026-004@parksmart.edu', crypt('student123', gen_salt('bf')), now(), now(), now()),
    (v_stu5_id,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'stu-2026-005@parksmart.edu', crypt('student123', gen_salt('bf')), now(), now(), now())
  on conflict (id) do nothing;

  insert into public.profiles (id, student_id, full_name, role, bike_number, department)
  values
    (v_admin_id, 'ADM-001', 'Dr. Kavitha Raman', 'admin', null, 'Campus Operations'),
    (v_guard_id, 'GRD-001', 'Suresh Kumar', 'guard', null, 'Main Gate Security'),
    (v_stu1_id,  'STU-2026-001', 'Aarav Mehta', 'student', 'TN-09-BK-1042', 'Computer Science'),
    (v_stu2_id,  'STU-2026-002', 'Priya Nair', 'student', 'TN-07-CX-4419', 'Mechanical Eng.'),
    (v_stu3_id,  'STU-2026-003', 'Rohan Verma', 'student', 'KA-01-MN-8821', 'Electrical Eng.'),
    (v_stu4_id,  'STU-2026-004', 'Ananya Iyer', 'student', 'TN-10-RT-3105', 'Civil Eng.'),
    (v_stu5_id,  'STU-2026-005', 'Karthik Subramanian', 'student', 'TN-09-PQ-7720', 'Data Science')
  on conflict (id) do nothing;

  -- Sample today bookings (for guard check-in testing)
  insert into public.bookings (user_id, slot_id, booking_date, bike_number, qr_token, status, arrived_at, verified_by)
  values
    (v_stu2_id, 2, current_date, 'TN-07-CX-4419', 'PARKSMART:' || to_char(current_date, 'YYYYMMDD') || ':S02:STU2026002:TN07CX4419', 'arrived', now() - interval '45 minutes', v_guard_id),
    (v_stu3_id, 3, current_date, 'KA-01-MN-8821', 'PARKSMART:' || to_char(current_date, 'YYYYMMDD') || ':S03:STU2026003:KA01MN8821', 'booked', null, null),
    (v_stu4_id, 5, current_date, 'TN-10-RT-3105', 'PARKSMART:' || to_char(current_date, 'YYYYMMDD') || ':S05:STU2026004:TN10RT3105', 'booked', null, null)
  on conflict do nothing;

  -- Sample tomorrow bookings (leaving B-07 and most bays open for demo student STU-2026-001)
  insert into public.bookings (user_id, slot_id, booking_date, bike_number, qr_token, status)
  values
    (v_stu2_id, 2, current_date + 1, 'TN-07-CX-4419', 'PARKSMART:' || to_char(current_date + 1, 'YYYYMMDD') || ':S02:STU2026002:TN07CX4419', 'booked'),
    (v_stu3_id, 4, current_date + 1, 'KA-01-MN-8821', 'PARKSMART:' || to_char(current_date + 1, 'YYYYMMDD') || ':S04:STU2026003:KA01MN8821', 'booked'),
    (v_stu5_id, 9, current_date + 1, 'TN-09-PQ-7720', 'PARKSMART:' || to_char(current_date + 1, 'YYYYMMDD') || ':S09:STU2026005:TN09PQ7720', 'booked')
  on conflict do nothing;

  -- Sample open occupied-slot report
  select id into v_booking_today_3 from public.bookings where user_id = v_stu3_id and booking_date = current_date limit 1;
  if v_booking_today_3 is not null then
    insert into public.reports (booking_id, slot_id, reported_by, booking_date, offender_bike_number, notes, status)
    values (
      v_booking_today_3,
      3,
      v_stu3_id,
      current_date,
      'TN-09-ZZ-9911',
      'Red commuter bike parked inside bay B-03 without a reservation.',
      'open'
    )
    on conflict do nothing;
  end if;

  -- Sample historical warning
  insert into public.warnings (user_id, reason, warning_date, penalty_status)
  values (
    v_stu5_id,
    'No-show after 09:30 cutoff. Reserved bay B-12 was auto-released.',
    current_date - 2,
    'warning_only'
  );
end $$;
