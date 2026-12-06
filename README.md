# Parksmart — College Bike-Parking Slot Booking System

**Never hunt for a bike spot again. Book tomorrow's slot tonight.**

Parksmart is a full-stack college bike-parking reservation system featuring a continuous 3D scroll-through landing page (Three.js + GSAP ScrollTrigger) and role-based web portals for **Students**, **Gate Security Guards**, and **Campus Administrators**, backed by **Supabase (PostgreSQL + Auth + Row Level Security)** with a zero-config **Local Mock Mode** (`VITE_USE_MOCK=true`).

---

## Features & Campus Policy Enforcement

- **3D Scroll-Through Landing Page (`/`)**: Procedural low-poly isometric campus diorama flying continuously along a `CatmullRomCurve3` camera + look-at path through all 7 scenes (Campus Overview → Phone Slot Grid → Glowing Reserved Bay → QR Gate Scan → Parked Bike & Report Occupied → Admin Control Room → Calm Campus CTA). Supports mobile portrait framing, capped pixel ratio (`<= 2`), instanced meshes, tab-visibility pause, and `prefers-reduced-motion` stepped controls.
- **Student Portal (`/student`)**: Student ID + Password login & bike registration, visual numbered slot grid for **tomorrow only**, strict **one booking per student per day**, **no cancellation**, live scannable **QR gate pass**, **Report occupied** button, and personal warning history.
- **Gate Guard Desk (`/guard`)**: Live camera QR scanner (with token input fallback), instant bike registration plate / student ID lookup, one-tap **Mark arrived**, and daily arrival roster.
- **Admin Console (`/admin`)**: Control total active slot capacity, configure daily no-show release cutoff time, trigger or schedule the daily no-show release job, block holiday dates, manage no-show warnings/penalties, and resolve occupied-slot reports (fine offender, report to college, and reassign student to a free bay).

---

## Tech Stack

- **Frontend**: React 19, Vite, TypeScript, Tailwind CSS v4, React Router
- **3D World**: Three.js, GSAP ScrollTrigger, procedural `CanvasTexture` UIs & `InstancedMesh`
- **Backend / Database**: Supabase (PostgreSQL, Auth, Row Level Security, Scheduled Edge Function / `pg_cron`)
- **QR Codes**: `qrcode` (student pass generation) + native `BarcodeDetector` / fallback input (guard desk)
- **Hosting**: Vercel (SPA) + Supabase (free tier)

---

## Quick Start (Local Demo / Mock Mode)

Run the entire app locally with zero external accounts using built-in localStorage persistence:

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Because `.env.example` sets `VITE_USE_MOCK=true`, the app boots seeded with **1 Admin, 1 Guard, 5 Students, and 20 numbered bays (`B-01`–`B-20`)**:

| Role | ID | Password | Bike Plate |
| :--- | :--- | :--- | :--- |
| Student | `STU-2026-001` | `student123` | `TN-09-BK-1042` |
| Guard | `GRD-001` | `guard123` | — |
| Admin | `ADM-001` | `admin123` | — |

Run unit tests and production build verification:

```bash
npx tsx --test src/lib/rules.test.ts
npm run build
```

---

## Supabase Setup (Production Database + Auth + RLS)

1. **Create a free Supabase project** at [supabase.com](https://supabase.com).
2. **Run the schema migration**: Open the Supabase SQL Editor and execute:
   - `supabase/migrations/0001_parksmart_schema.sql`
   This creates `profiles`, `slots`, `bookings` (with `UNIQUE(slot_id, booking_date)` and `UNIQUE(user_id, booking_date)`), `reports`, `warnings`, `settings`, `blocked_dates`, Row Level Security policies, business-rule triggers, and the `release_no_show_bookings()` function.
3. **Run the seed script**: Execute `supabase/seed.sql` in the SQL Editor to seed 1 admin, 1 guard, 5 students, and 20 slots.
4. **Configure environment variables** in `.env.local`:
   ```env
   VITE_USE_MOCK=false
   VITE_SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
   VITE_SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_KEY"
   ```
5. **Schedule the daily no-show release job**:
   - **Option A (`pg_cron`)**: Enable `pg_cron` in Supabase Extensions and schedule:
     ```sql
     select cron.schedule(
       'parksmart-daily-no-show-release',
       '30 9 * * *',
       $$ select public.release_no_show_bookings(current_date); $$
     );
     ```
   - **Option B (Supabase Edge Function)**:
     ```bash
     supabase functions deploy release-no-shows
     supabase secrets set CRON_SECRET=your-secret-token
     ```
     Then add a daily Cron trigger in the Supabase Dashboard pointing to `release-no-shows`.

---

## Higgsfield / `scroll-world` Video-Chain Asset Notes

If you later acquire **Higgsfield CLI** (with credits) or **Monid CLI** plus Python Pillow (`pip install pillow`) and `cwebp`, you can generate pre-rendered 16:9 desktop + 9:16 mobile video chains using the `oso95/scroll-world` workflow:

1. Clone `oso95/scroll-world` locally (excluded via `.gitignore`).
2. Follow `scroll-world/skills/scroll-world/SKILL.md` to generate the 7 scene stills, dive-in clips, and frame-locked connectors (extracting actual last/first frames with `ffmpeg`).
3. Encode desktop masters (`1080p`, `-g 8`, `crf 20`) and portrait mobile clips (`720w`, `-g 4`, `crf 23`), keeping large `.mp4` assets on CDN/object storage rather than Git.

By default, Parksmart ships with the zero-cost **Three.js + GSAP ScrollTrigger** procedural 3D world implementing the same 7-scene continuous flight.

---

## Deploying to Vercel

1. Push the repository to GitHub (ensure `scroll-world/`, `.env.local`, and `*.mp4` stay ignored).
2. Import the repository in [vercel.com](https://vercel.com) with Framework Preset **Vite**.
3. Set environment variables in Vercel Project Settings:
   - `VITE_USE_MOCK` (`false` for live Supabase, or `true` for standalone demo)
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Add a `vercel.json` SPA rewrite (already included) so `/login`, `/student`, `/guard`, and `/admin` resolve cleanly on refresh.
