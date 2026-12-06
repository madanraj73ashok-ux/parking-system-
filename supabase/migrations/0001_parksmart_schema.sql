-- ============================================================================
-- Parksmart — College Bike Parking Slot Booking System
-- Migration: 0001_parksmart_schema.sql
-- Tables: profiles, slots, bookings, reports, warnings, settings, blocked_dates
-- Includes: Row Level Security (RLS), business-rule triggers, daily release job
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. PROFILES (1:1 with auth.users; students register student_id + bike_number)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  student_id text not null unique,
  full_name text not null,
  role text not null default 'student' check (role in ('student', 'guard', 'admin')),
  bike_number text,
  department text not null default 'General',
  created_at timestamptz not null default now(),
  constraint student_requires_bike check (
    role <> 'student' or (bike_number is not null and length(trim(bike_number)) >= 5)
  )
);

-- ----------------------------------------------------------------------------
-- 2. SLOTS (Individually numbered bike bays, admin-controlled capacity)
-- ----------------------------------------------------------------------------
create table if not exists public.slots (
  id integer primary key,
  slot_number integer not null unique check (slot_number > 0),
  label text not null unique,
  zone text not null default 'North Shade',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. SETTINGS (Single-row campus configuration)
-- ----------------------------------------------------------------------------
create table if not exists public.settings (
  id integer primary key default 1 check (id = 1),
  total_slots integer not null default 20 check (total_slots between 5 and 200),
  no_show_release_time text not null default '09:30'
    check (no_show_release_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  booking_open_hour integer not null default 0 check (booking_open_hour between 0 and 23),
  campus_name text not null default 'Northgate Engineering College',
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 4. BLOCKED DATES (Holidays / campus maintenance closures)
-- ----------------------------------------------------------------------------
create table if not exists public.blocked_dates (
  id uuid primary key default gen_random_uuid(),
  blocked_date date not null unique,
  reason text not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 5. BOOKINGS (One booking per student per day; one booking per slot per day)
-- ----------------------------------------------------------------------------
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  slot_id integer not null references public.slots(id) on delete restrict,
  booking_date date not null,
  bike_number text not null,
  qr_token text not null unique,
  status text not null default 'booked'
    check (status in ('booked', 'arrived', 'released', 'no_show', 'reassigned')),
  arrived_at timestamptz,
  verified_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint bookings_unique_slot_per_day unique (slot_id, booking_date),
  constraint bookings_unique_user_per_day unique (user_id, booking_date)
);

create index if not exists idx_bookings_date_status on public.bookings (booking_date, status);
create index if not exists idx_bookings_bike_number on public.bookings (upper(bike_number));

-- ----------------------------------------------------------------------------
-- 6. REPORTS ("Report occupied" flow with admin fine / college report / reassign)
-- ----------------------------------------------------------------------------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  slot_id integer not null references public.slots(id) on delete restrict,
  reported_by uuid not null references public.profiles(id) on delete cascade,
  booking_date date not null,
  offender_bike_number text,
  notes text not null default '',
  status text not null default 'open' check (status in ('open', 'resolved')),
  resolution_action text check (
    resolution_action is null or resolution_action in (
      'reassigned_only', 'fined_offender', 'reported_to_college', 'dismissed'
    )
  ),
  fine_amount numeric(10, 2),
  reassigned_slot_id integer references public.slots(id) on delete set null,
  resolved_by uuid references public.profiles(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_reports_status on public.reports (status, created_at desc);

-- ----------------------------------------------------------------------------
-- 7. WARNINGS (No-show warnings & admin penalty decisions)
-- ----------------------------------------------------------------------------
create table if not exists public.warnings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  reason text not null,
  warning_date date not null default current_date,
  penalty_status text not null default 'warning_only'
    check (penalty_status in (
      'warning_only', 'fine_issued', 'suspended_3_days', 'reported_to_college'
    )),
  penalty_note text,
  decided_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_warnings_user on public.warnings (user_id, created_at desc);

-- ============================================================================
-- HELPER FUNCTIONS & BUSINESS RULE TRIGGERS
-- ============================================================================

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- Enforce next-day-only booking & non-blocked date at the database level
create or replace function public.enforce_booking_rules()
returns trigger
language plpgsql
as $$
declare
  v_role text;
  v_slot_active boolean;
begin
  v_role := public.current_user_role();

  if tg_op = 'INSERT' then
    -- Students can only book for tomorrow (next calendar day)
    if coalesce(v_role, 'student') = 'student' and new.booking_date <> (current_date + 1) then
      raise exception 'Bookings are only allowed for tomorrow (%).', (current_date + 1);
    end if;

    -- Reject blocked dates
    if exists (select 1 from public.blocked_dates where blocked_date = new.booking_date) then
      raise exception 'Selected date (%) is blocked by administration.', new.booking_date;
    end if;

    -- Verify slot is active
    select is_active into v_slot_active from public.slots where id = new.slot_id;
    if not coalesce(v_slot_active, false) then
      raise exception 'Selected slot is inactive or does not exist.';
    end if;
  end if;

  -- Prevent students from cancelling or modifying bookings once created
  if tg_op = 'UPDATE' and coalesce(v_role, 'student') = 'student' then
    raise exception 'Bookings are final and cannot be cancelled or modified by students.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_booking_rules on public.bookings;
create trigger trg_enforce_booking_rules
  before insert or update on public.bookings
  for each row execute function public.enforce_booking_rules();

-- Daily Scheduled No-Show Release Function
-- Marks unarrived ('booked') reservations as 'no_show' and records warnings
create or replace function public.release_no_show_bookings(p_target_date date default current_date)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cutoff text;
  v_released integer := 0;
  v_rec record;
begin
  select no_show_release_time into v_cutoff from public.settings where id = 1;
  v_cutoff := coalesce(v_cutoff, '09:30');

  for v_rec in
    select id, user_id, booking_date
    from public.bookings
    where booking_date = p_target_date
      and status = 'booked'
  loop
    update public.bookings
    set status = 'no_show'
    where id = v_rec.id;

    insert into public.warnings (user_id, booking_id, reason, warning_date, penalty_status)
    select
      v_rec.user_id,
      v_rec.id,
      format('No-show after %s cutoff on %s. Reserved slot was auto-released.', v_cutoff, v_rec.booking_date),
      v_rec.booking_date,
      'warning_only'
    where not exists (
      select 1 from public.warnings where booking_id = v_rec.id
    );

    v_released := v_released + 1;
  end loop;

  return v_released;
end;
$$;

-- Admin helper to sync slot count cleanly
create or replace function public.sync_slot_capacity(p_total_slots integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  i integer;
begin
  if public.current_user_role() <> 'admin' then
    raise exception 'Only administrators can modify slot capacity.';
  end if;

  if p_total_slots < 5 or p_total_slots > 200 then
    raise exception 'Slot capacity must be between 5 and 200.';
  end if;

  for i in 1..p_total_slots loop
    insert into public.slots (id, slot_number, label, zone, is_active)
    values (
      i,
      i,
      'B-' || lpad(i::text, 2, '0'),
      case when i <= 10 then 'North Shade' when i <= 20 then 'Central Bay' else 'East Annex' end,
      true
    )
    on conflict (id) do update set is_active = true;
  end loop;

  update public.slots set is_active = false where slot_number > p_total_slots;
  update public.settings set total_slots = p_total_slots, updated_at = now() where id = 1;
end;
$$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.slots enable row level security;
alter table public.settings enable row level security;
alter table public.blocked_dates enable row level security;
alter table public.bookings enable row level security;
alter table public.reports enable row level security;
alter table public.warnings enable row level security;

-- PROFILES policies
create policy "Users read own profile; guards and admins read all"
  on public.profiles for select
  using (auth.uid() = id or public.current_user_role() in ('guard', 'admin'));

create policy "Users insert own student profile"
  on public.profiles for insert
  with check (auth.uid() = id and role = 'student');

create policy "Users update own bike_number; admins update any"
  on public.profiles for update
  using (auth.uid() = id or public.current_user_role() = 'admin')
  with check (
    (auth.uid() = id and role = public.current_user_role())
    or public.current_user_role() = 'admin'
  );

-- SLOTS policies
create policy "Authenticated users read slots"
  on public.slots for select
  using (auth.role() = 'authenticated');

create policy "Admins manage slots"
  on public.slots for all
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

-- SETTINGS policies
create policy "Authenticated users read settings"
  on public.settings for select
  using (auth.role() = 'authenticated');

create policy "Admins update settings"
  on public.settings for update
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

-- BLOCKED DATES policies
create policy "Authenticated users read blocked dates"
  on public.blocked_dates for select
  using (auth.role() = 'authenticated');

create policy "Admins manage blocked dates"
  on public.blocked_dates for all
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

-- BOOKINGS policies
create policy "Authenticated users read bookings for grid & verification"
  on public.bookings for select
  using (auth.role() = 'authenticated');

create policy "Students create own booking for tomorrow"
  on public.bookings for insert
  with check (
    auth.uid() = user_id
    and public.current_user_role() = 'student'
    and booking_date = (current_date + 1)
  );

create policy "Guards mark arrived; admins manage bookings"
  on public.bookings for update
  using (public.current_user_role() in ('guard', 'admin'))
  with check (public.current_user_role() in ('guard', 'admin'));

create policy "Only admins can delete bookings"
  on public.bookings for delete
  using (public.current_user_role() = 'admin');

-- REPORTS policies
create policy "Students read own reports; admins and guards read all"
  on public.reports for select
  using (reported_by = auth.uid() or public.current_user_role() in ('guard', 'admin'));

create policy "Students create reports for own bookings"
  on public.reports for insert
  with check (
    reported_by = auth.uid()
    and exists (
      select 1 from public.bookings b
      where b.id = booking_id and b.user_id = auth.uid()
    )
  );

create policy "Admins resolve reports"
  on public.reports for update
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

-- WARNINGS policies
create policy "Students read own warnings; admins read all"
  on public.warnings for select
  using (user_id = auth.uid() or public.current_user_role() = 'admin');

create policy "Admins manage warnings and penalties"
  on public.warnings for all
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

-- ============================================================================
-- OPTIONAL: pg_cron schedule (run in Supabase SQL editor if pg_cron is enabled)
-- ============================================================================
-- select cron.schedule(
--   'parksmart-daily-no-show-release',
--   '30 9 * * *',
--   $$ select public.release_no_show_bookings(current_date); $$
-- );
