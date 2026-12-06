# QuoteEase — Markanda Interiors

Estimates, bills and material lists. Next.js + Supabase.

## What is inside
- `src/lib/pricing.ts` — all money maths (sq ft, discounts, totals, lakh format, amount in words). Tests in `pricing.test.ts`.
- `src/app` — screens: login, home, clients, rate card.
- `supabase/migrations/001_init.sql` — database tables and access rules. Run first.
- `supabase/seed.sql` — your price list and discount tiers. Run second.
- `supabase/migrations/002_features.sql` — settings, terms templates, approval links, bills, payments, material lists, labour. Run third.
- `supabase/migrations/003_audit_fixes.sql` — stricter rules (sales cannot delete projects or forge approvals). Run fourth.
- `.env.example` — copy to `.env.local` and fill in the Supabase URL and anon key.

## Run on a computer (needs Node 20+)
```
npm install --legacy-peer-deps
copy .env.example .env.local      (then edit it)
npm run dev                       (open http://localhost:3000)
npm test                          (runs the pricing tests)
```

## Set-up order
1. Supabase: create project, turn OFF "Allow new users to sign up", run both SQL files, then add users (yours first, so you become Owner).
2. Put the Project URL and anon key in `.env.local`. Never use the service_role key here.
3. Push this folder to your private GitHub repo, then connect it to Cloudflare.

## Cloudflare (Workers Builds, connect the GitHub repo)
- Build command: `npx opennextjs-cloudflare build`
- Deploy command: `npx wrangler deploy`
- Build variables (Settings > Build > Variables): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Also add the same two as Variables at runtime (Settings > Variables and Secrets).
- Worker size now about 1.3 MB compressed; the free plan limit is 3 MB.
