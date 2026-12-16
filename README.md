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
| **Admin** | Signs in with the **admin password** (account `VITE_SITE_EMAIL` / `VITE_ADMIN_EMAIL`) | Add, edit, delete logs; attach **0–3 compressed photos** per log; **Export** all logs as CSV (Excel) |
| **Visitor** | Signs in with the shared **visitor password** (account `VITE_VISITOR_EMAIL`) | Search and view logs + photos (read-only) |

There is **no email sign-up / sign-in** in the UI. Access is Visitor vs Admin + password only. Photos are resized in the browser (max edge ~1280px, JPEG) before upload. Videos are rejected. Files live in Supabase Storage (`activity-photos`), not in the Postgres row.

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
