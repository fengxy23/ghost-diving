# Ghost Diving — Hong Kong

Mobile-friendly map app for logging ghost diving activities around Hong Kong waters.

## Stack

- React + TypeScript (Vite)
- Leaflet / OpenStreetMap + HK eSeaGo depth charts
- Storage: `localStorage` (default) or **Supabase** (shared team password)

## Develop (local storage only)

```bash
npm install
npm run dev
```

Without Supabase env vars, the app runs unlocked and saves logs in the browser.

## Supabase + shared site password

The team password is **not** hard-coded in the app. It is the password of one shared Auth user. Anyone who knows that password can unlock the map and sync logs.

### What you do in Supabase (required)

1. **Create a project** at [https://supabase.com/dashboard](https://supabase.com/dashboard)

2. **Run the schema**  
   Dashboard → **SQL Editor** → New query → paste contents of [`supabase/schema.sql`](supabase/schema.sql) → **Run**

3. **Create the shared team user**  
   Dashboard → **Authentication** → **Users** → **Add user**  
   - Email: e.g. `team@yourdomain.com` (must match `VITE_SITE_EMAIL`)  
   - Password: this **is** the site entry password — share it only with your team  
   - Prefer **Auto Confirm User** so you do not need email verification

4. **(Recommended) Turn off public sign-ups**  
   Authentication → **Providers** → Email → disable **Enable sign ups**  
   (so strangers cannot register; only your shared user exists)

5. **Copy API keys**  
   Project Settings → **API**  
   - Project URL → `VITE_SUPABASE_URL`  
   - `anon` `public` key → `VITE_SUPABASE_ANON_KEY`

6. **Create env file** in the project root:

```bash
copy .env.example .env.local
```

Fill in:

```env
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
VITE_SITE_EMAIL=team@yourdomain.com
```

7. Restart the dev server:

```bash
npm run dev
```

You should see the **password unlock** screen. After unlock, new logs are stored in the `activities` table (Table Editor).

### Confirm data in Supabase

Dashboard → **Table Editor** → `activities` — rows should match map pins after you Save.

## Build

```bash
npm run build
npm run preview
```

## Deploy to GitHub Pages

Pushing to `main` runs [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml).

### One-time setup on GitHub

1. Create a public repo (e.g. `ghost-diving`).
2. Repo → **Settings** → **Pages** → Build and deployment → Source: **GitHub Actions**.
3. Repo → **Settings** → **Secrets and variables** → **Actions** → add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` (publishable / anon key only — never the secret key)
   - `VITE_SITE_EMAIL`
4. Push `main`. After the workflow succeeds, the site is at:
   `https://<your-username>.github.io/ghost-diving/`
