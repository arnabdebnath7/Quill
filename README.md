# Quill

A private trading & life journal: trades, journal entries, daily check-ins, live quotes, and
**Mimo**, an evidence-only AI coach. Built with Next.js 16, React 19, Drizzle ORM (Postgres),
Firebase Auth (Google sign-in) and Tailwind CSS 4.

Production: https://quill-nine.vercel.app

## Local development

```bash
cp .env.example .env.local     # fill in DATABASE_URL (and optionally OPENAI_API_KEY)
npm install
node scripts/ensure-auth-schema.mjs
npm run dev                    # http://localhost:3000
```

Useful commands:

| command | what it does |
| --- | --- |
| `npm run build` | Safely adds the Firebase auth columns if missing, then runs `next build` |
| `npm run lint` / `npx tsc --noEmit` | lint and type-check |
| `node scripts/generate-icons.mjs` | regenerate all PNG icons from `src/app/icon.svg` |

The auth-schema script is additive and idempotent. It preserves existing users and never truncates
the `users` table.

## Firebase setup (sign-in)

The public web config lives in `src/lib/firebase-config.ts`; the server verifies every Firebase
ID token against Google's public keys (`src/lib/firebase-token.ts`) before it creates a Quill
session, so no service-account key is needed.

Checklist in the [Firebase console](https://console.firebase.google.com/) for project
**parallel-979e8**:

1. **Authentication → Sign-in method** — enable **Google** and set a project support email.
2. **Authentication → Settings → Authorized domains** — ensure `quill-nine.vercel.app` is present.
   Add `localhost` only when testing locally, and add any preview hostname you actually use.
3. If Google returns `redirect_uri_mismatch`, check the Google OAuth client used by Firebase and
   ensure its authorised redirect URI is
   `https://parallel-979e8.firebaseapp.com/__/auth/handler`.

## Deploying on Vercel

Set the environment variables from `.env.example` in the Vercel project (`DATABASE_URL` is
required, `OPENAI_API_KEY` optional). The Vercel build command is `npm run build`; it runs the
safe auth-schema migration before compiling the app.

## Project layout

```
src/app/(app)/*        authenticated pages (dashboard, today, trades, journal, insights, …)
src/app/api/*          route handlers (auth, trades, journal, watchlist, check-ins, quotes, Mimo)
src/app/login/*        Google sign-in page
src/lib/*              shared logic: auth/sessions, Firebase, markets & FX, readiness, intelligence
src/db/*               Drizzle schema + connection
public/sw.js           production-only service worker (offline fallback, never caches /api)
```

Android: see `APK.md`.
