# AIMRANK — Project Context

## Overview
Hyper-gamified, dark-themed digital identity and skill-ranking platform.
Converts human ego into a self-reinforcing viral loop via percentile rankings
and shareable Flex Cards.

## Current Status (Day 3)
- [x] Aim test engine (calibrated scoring)
- [x] Dark theme UI system
- [x] Flex Card generator (PNG download)
- [x] Leaderboard page (seed data + Supabase fetch)
- [x] Live Activity feed
- [x] 5 free attempts / freemium UI
- [x] Google OAuth via Supabase Auth
- [x] Real database schema (test_results, profiles)
- [x] Scores save to Supabase when logged in
- [ ] Stripe payments
- [ ] Friend challenge links
- [ ] Multiple test types (typing, reaction)
- [ ] User profile pages
- [ ] Anti-cheat / rate limiting
- [ ] Custom domain + Vercel deploy

## Tech Stack
- Next.js 14 (App Router)
- Tailwind CSS + Framer Motion
- Supabase (Auth + PostgreSQL)
- Vercel (planned: hosting)

## File Structure
```
app/
  page.js              — Main app (landing, test, results)
  layout.js            — Root layout + AuthProvider wrap
  global.css           — Design system
  leaderboard/
    page.js            — Leaderboard (fetches from Supabase)
  auth/callback/
    route.js           — OAuth callback handler
components/
  AuthProvider.js      — Auth context (Google OAuth)
lib/
  aimEngine.js         — Scoring + percentile math
  leaderboardData.js   — Seed data + user merge
  liveActivity.js      — Fake event generator
  supabase.js          — Supabase client
sql/
  schema.sql           — Database setup
```

## Design System
- Background: #0a0a0f
- Primary: #00f0ff (cyan)
- Secondary: #ff0055 (pink)
- Success: #00ff88
- Font: Inter + JetBrains Mono
- Effects: glassmorphism, glow-cyan, gradient-border

## Business Model
- Freemium: 5 free attempts/day
- Premium: $2.99/mo (unlimited + leaderboard + badges)
- Revenue: Native ad slots + subscriptions

## Environment Variables
Copy `.env.local.example` to `.env.local` and fill in Supabase credentials.

## Next Priority (Day 4)
Set up Supabase project, run schema.sql, enable Google Auth provider,
test login flow end-to-end. Then deploy to Vercel with custom domain.
