# Sevana

Sevana is a care platform for people living with serious mental health conditions and the people around them.
This repository starts with the **Survivor** role, built from the Figma file *SEVANA – Mental Wellbeing* (page "Survivor").

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static build in dist/
```

The app uses hash routing and relative asset paths, so `dist/` can be hosted on any static host.

## What's in the Survivor role

| Area | Route | Figma section |
| --- | --- | --- |
| Sign up, verify email, log in, forgot / new password | `/signup`, `/verify`, `/login`, `/forgot-password`, `/new-password` | Authentication screens |
| Choose role | `/create-account` | Authentication screens |
| Choose plan, Basics, Care circle, Life journey, Health journey | `/onboarding/*` | Onboarding |
| Home: Day 0 and "this week" dashboards | `/app` | Home, Section 17 |
| Talk with Seva | `/app/seva` | Seva |
| Daily check-in (snapshot + quick note, calendar) | `/app/check-in` | Daily Check-in |
| Care team, appointments, medicine | `/app/care` | Section 16 |
| Life & health timeline | `/app/timeline` | Timeline |
| Insights (unlocks after 7 check-ins) | `/app/insights` | INSIGHTS |
| Profile | `/app/profile` | Profile |
| Goals, Journal | `/app/goals`, `/app/journal` | Goals, Your Journal |
| Share, Community, Resources | `/app/share`, `/app/community`, `/app/resources` | Share, Community, Resources |
| Settings (account, privacy, plans, notifications) | `/app/settings` | Settings |

Plans gate features the way the plan table in Figma describes: **Foundation** (free) locks Goals, Journal, Insights, Share and Resources; **Pathway** opens those; **Bridge** adds Community and the care circle. In the preview you can switch plans from *Settings → Plans and billing*.

## Data

Everything is stored in the browser (`localStorage`, see `src/store.tsx`) so the preview works without a backend. The types in `store.tsx` are the shapes the Supabase tables should mirror when the database is connected. Seva replies are scripted placeholders until the AI service is wired up.

## Design tokens

Poppins; sage `#6B9888`, light sage `#F0F5F3`, dark green `#2D4039`, text `#00081F` / `#545A69`, borders `#E6E6E9`; pill buttons and inputs. See `src/index.css`.

Illustrations in `src/assets/illustrations` were cut from Figma renders. Replace them with the original exports from Figma for full resolution.

## Email verification codes (Supabase Auth)

1. Copy `.env.example` to `.env` and fill in your Supabase Project URL and anon key.
2. In Supabase → Authentication → Email Templates, make **Confirm signup** and **Reset password** send the code: use `{{ .Token }}` in the template instead of `{{ .ConfirmationURL }}`.
3. Restart `npm run dev`. Sign up, Resend and Forgot password now send real 6-digit codes.

Without these keys the app runs in preview mode: no email is sent and any 6-digit code is accepted.

## Seva AI (free tier)

Seva floats as a bubble on every signed-in screen, with tips for that page and a chat. Replies come from the
`seva-chat` Supabase Edge Function, which calls the Gemini API. Without it, Seva falls back to scripted replies.

1. Get a free API key at https://aistudio.google.com/apikey.
2. Supabase dashboard > Edge Functions > Secrets: add `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`, the model id shown in AI Studio).
3. Deploy `supabase/functions/seva-chat/index.ts` as a function named `seva-chat`
   (dashboard > Edge Functions > Deploy a new function > Via editor, or `supabase functions deploy seva-chat`).

Seva's personality and rules live in the `SYSTEM` text at the top of that file. Page tips live in `src/lib/seva.ts`.
