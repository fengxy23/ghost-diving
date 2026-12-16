# Ghost Diving — Hong Kong

Mobile-friendly map app for logging ghost diving activities around Hong Kong waters.

## Stack

- React + TypeScript (Vite)
- Leaflet / OpenStreetMap + HK eSeaGo depth charts
- Hong Kong Observatory open weather/tide data (browser cache ~15 minutes; dive-area “now” rain/air + HK-wide outlook)
- Storage: `localStorage` (default) or **Supabase** (shared cloud logs)

## Roles (Supabase mode)

| Role | Who | Can do |
|------|-----|--------|
| **Admin** | Signs in with the **admin password** (account `VITE_SITE_EMAIL` / `VITE_ADMIN_EMAIL`) | Add, edit, delete **dive logs**; attach **0–3 compressed photos** per log; **Export** logs as CSV; also full ghost-net reports |
| **Visitor** | Signs in with the shared **visitor password** (account `VITE_VISITOR_EMAIL`) | Search and view dive logs + photos (read-only); **add / edit / delete ghost-net spot reports** |

There is **no email sign-up / sign-in** in the UI. Access is Visitor vs Admin + password only.

**Ghost net reports** (toolbar **Report**): red map pins for nets spotted on fun dives. Fields: location, date found, estimated size (Small / Medium / Large / Huge), optional notes, **0–1 photo**. Dive logs stay **blue** pins and remain admin-write only.

**Locate** (toolbar, before Report): asks for GPS, recentres the map, and shows a **teal pulsing ring** (“you are here”, not a pin). Tap Locate again to hide it. **Admin:** tap the GPS dot to start a dive log there. **Report:** if GPS is on, choose **Use my location** or **Use map centre**; otherwise Report uses the map centre. Existing map-tap / drag / coordinate flows stay available.

Photos are resized in the browser (max edge ~1280px, JPEG) before upload. Videos are rejected. Dive-log files live in Storage bucket `activity-photos`; net report photos in `ghost-net-photos`.

## Develop (local storage only)

```bash
npm install
npm run dev
```

Without Supabase env vars, the app runs unlocked and saves logs in the browser.

## Supabase setup

### 1. Project + schema

1. Create a project at [https://supabase.com/dashboard](https://supabase.com/dashboard)
2. **SQL Editor** → paste [`supabase/schema.sql`](supabase/schema.sql) → **Run**  
   (If the table already exists, run [`supabase/rls-admin-viewers.sql`](supabase/rls-admin-viewers.sql) and [`supabase/activity-photos.sql`](supabase/activity-photos.sql) instead of the full schema.)
3. Also run [`supabase/ghost-net-reports.sql`](supabase/ghost-net-reports.sql) once (table + RLS + `ghost-net-photos` bucket). Any authenticated user can write these reports; dive logs stay admin-only.
4. In the activities SQL, confirm the admin email inside `is_activities_admin()` matches your admin account (default: `hkghostdiving@gmail.com`).
5. Confirm Storage shows private buckets `activity-photos` and `ghost-net-photos`.

### 2. Auth users + settings (important)

1. **Authentication → Users** — keep your admin user (`hkghostdiving@gmail.com`) with the **admin password** you already use.
2. **Add one shared visitor user** (example: `visitor@hkghostdive.github.io`) and set its password to the **visitor password** you will share with the dive group.  
   Autocomplete / real inbox is not required; this address is only used behind the scenes.
3. **Authentication → Providers → Email** — **disable public sign-ups** so outsiders cannot self-register. Keep Email provider enabled (password sign-in still needs it).
4. **Turn off Confirm email** (recommended). New users you create in the dashboard should be usable immediately.

### 3. Env file

```bash
cp .env.example .env.local
```

```env
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
VITE_SITE_EMAIL=hkghostdiving@gmail.com
VITE_VISITOR_EMAIL=visitor@hkghostdive.github.io
```

Restart:

```bash
npm run dev
```

You should see **Visitor / Admin** and a password field. Visitors browse read-only; admin can tap the map to log.

## Build

```bash
npm run build
npm run preview
```

## Deploy to GitHub Pages

Pushing to `main` runs [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml).

### One-time setup on GitHub

1. Repo → **Settings** → **Pages** → Source: **GitHub Actions**.
2. Repo → **Settings** → **Secrets and variables** → **Actions** → set:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` (anon / publishable key only)
   - `VITE_SITE_EMAIL` (admin email)
   - `VITE_VISITOR_EMAIL` (shared visitor account email)
3. Push `main`. Org site: `https://hkghostdive.github.io/`

Rotate the visitor password in Supabase (Users → visitor → reset password) whenever you want to cut old shared access. Admin password stays on the admin user only.
