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
| **Admin** | Email in `VITE_SITE_EMAIL` / `VITE_ADMIN_EMAIL` (and matching SQL) | Add, edit, delete logs; attach **0–3 compressed photos** per log; **Export** all logs as CSV (Excel) |
| **Viewer** | Anyone who signs up or signs in with another email | Search and view logs + photos (read-only) |

Photos are resized in the browser (max edge ~1280px, JPEG) before upload. Videos are rejected. Files live in Supabase Storage (`activity-photos`), not in the Postgres row.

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
3. In that SQL, confirm the admin email inside `is_activities_admin()` matches your admin account (default: `hkghostdiving@gmail.com`).
4. Confirm Storage shows a private bucket named `activity-photos` after the SQL runs.

### 2. Auth settings (important)

1. **Authentication → Users** — keep your admin user (`hkghostdiving@gmail.com`) with the password you already set.
2. **Authentication → Providers → Email** — **enable sign-ups** so visitors can create viewer accounts.
3. **Turn off Confirm email** (recommended for this app).  
   Supabase’s free email sender has a low rate limit; with confirmations on, sign-up fails with “email rate limit exceeded” and **no user is created**. With confirmations off, viewers are signed in immediately and appear under Authentication → Users.

### 3. Env file

```bash
cp .env.example .env.local
```

```env
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
VITE_SITE_EMAIL=hkghostdiving@gmail.com
```

Restart:

```bash
npm run dev
```

You should see **Sign in / Sign up**. Admin can tap the map to log; viewers can search and open markers read-only.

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
3. Push `main`. Org site: `https://hkghostdive.github.io/`
