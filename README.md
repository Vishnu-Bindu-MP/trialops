# TrialOps

**A clinical trial management system (CTMS) with AI agents, built with Next.js and PostgreSQL.**

🔗 **Live app:** https://trialops-flax.vercel.app
🔐 Demo access is shared privately on request.

> All hospitals, patients, staff and data in TrialOps are **fictional**. No real patient data is used.

---

## What it does

TrialOps helps a clinical research team run trials across several hospitals:

- **Trials & hospitals:** create trials, add hospitals (sites), and set enrollment targets. Only **active** trials accept new patients.
- **Patients:** add patients, track their status (screening, enrolled, withdrawn) and open a detail page with their visits, side effects and full change history.
- **Visits:** schedule check-ups and mark them done or missed. Views for upcoming, unmarked and missed visits.
- **Side effects (adverse events):** report and filter by severity. Serious ones appear on the dashboard straight away.
- **Support tickets:** P1–P4 priorities with SLA deadlines (4, 8, 24 and 72 hours), and overdue tickets highlighted.
- **Dashboard:** "Needs attention today" cards (serious side effects, hospitals behind target, hospitals with no coordinator, missed visits, overdue tickets) and key numbers per trial.
- **Staff management:** add users, temporary passwords, forced first-login password change, edit, deactivate and reactivate, "log out everywhere".
- **Audit log:** every change is recorded with who, what, when, and the old and new values. Entries can't be edited or deleted.
- **CSV export:** patients and side effects, with protection against CSV injection. Every export is audited.
- **Phone layout:** a top bar with a ☰ menu and a slide-in sidebar. Wide tables scroll sideways.

## AI agents (Google Gemini)

| Agent | What it does | Safety |
|---|---|---|
| **AI Assistant** | Explains how the app works and clinical-trial and IT-support terms | Can't see live data; never gives medical advice |
| **Analytics Agent** | Answers data questions in plain English by writing SQL | Read-only, one `SELECT` per call, 5-second limit, max 50 rows; shows the SQL it used |
| **Support Agent** | Investigates a ticket and proposes one fix | **Human in the loop:** an admin must approve; only whitelisted fixes; every fix is re-checked and audited |

All AI calls have a time limit and fall back to a backup model if Gemini is busy. A daily limit protects the free quota.

## Roles

| Role | Can do |
|---|---|
| **Admin** | Everything, across all hospitals, plus Users, Trials & hospitals, Audit log and AI Activity |
| **Coordinator** | Day-to-day work at **their own hospital only**: patients, visits, side effects, tickets |
| **Viewer** | Sees all hospitals, the dashboard and Analytics; can't manage users or trials |

Access rules are enforced **on the server**, not just hidden in the menu. A coordinator who opens another hospital's patient by URL gets "not found".

## Security

- Passwords hashed with **bcrypt** (cost 12); no passwords in code or in the repo
- **HMAC-signed session cookie** (httpOnly, SameSite, Secure), 8-hour expiry; tampered cookies are rejected
- **Central login guard** (`proxy.ts`) in front of every page, plus a full check on each page (defence in depth)
- **Account lockout** after 5 wrong passwords for 15 minutes; the same error message for a wrong email or a wrong password (no user enumeration); equal response timing
- **Session version:** a password change, reset or deactivation logs out every existing session
- **Security headers:** Content-Security-Policy, HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy
- **Parameterized SQL** everywhere; the AI's SQL runs read-only with limits
- Records are never deleted: users are deactivated and patients withdrawn, which keeps the audit history (in the spirit of FDA 21 CFR Part 11)

## Tech stack

| Layer | Technology |
|---|---|
| Framework | **Next.js 16** (App Router, Server Components, Server Actions, Cache Components), TypeScript |
| Styling | Tailwind CSS v4, Playfair Display + Public Sans |
| Database | **PostgreSQL on Neon** (serverless), Drizzle ORM / drizzle-kit, `pg` |
| AI | Google Gemini via the **Vercel AI SDK** (tool calling, multi-step agents) |
| Auth | bcryptjs, Node `crypto` (HMAC-SHA256) |
| Testing | **Vitest** |
| Hosting | **Vercel** (Hobby plan, Singapore region) |

Everything runs on free tiers.

## Quality

- **Automated tests (Vitest):** 18 tests for the session cookie (tampering, expiry, wrong secret) and CSV export (quoting, CSV injection). Run with `npm test`.
- **User acceptance testing:** a 19-step test round across all three roles, security and phone, run on the live site.
- **Defect log:** 15 defects found during testing and fixed. Examples: a page reachable without login, coordinators seeing other hospitals, an AI request that could hang for 5 minutes.

## Run it locally

**Requirements:** Node.js 20.9 or newer, and a free [Neon](https://neon.tech) PostgreSQL database and [Google AI Studio](https://aistudio.google.com) API key.

```bash
git clone https://github.com/Vishnu-Bindu-MP/trialops.git
cd trialops
npm install
```

Create a file called `.env.local` in the project folder. Fill in your own values and never commit this file:

```
DATABASE_URL=            # Neon connection string (direct)
DATABASE_URL_POOLED=     # Neon connection string (pooled)
GOOGLE_GENERATIVE_AI_API_KEY=
SESSION_SECRET=          # at least 32 random characters
DEMO_PASSWORD_ASHA=      # passwords for the four demo accounts
DEMO_PASSWORD_RAVI=
DEMO_PASSWORD_MEERA=
DEMO_PASSWORD_VIKRAM=
DEMO_ROSTER=on           # optional: hidden reviewer shortcut on the login page
```

Then set up the database and start the app:

```bash
npx drizzle-kit push     # create the tables
npm run db:seed          # fill in fictional demo data (WARNING: wipes existing data)
npm run db:passwords     # set the demo account passwords from .env.local
npm run dev              # open http://localhost:3000
```

### Useful commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the app in development mode |
| `npm run build` | Production build (also type-checks) |
| `npm test` | Run the automated tests |
| `npm run db:seed` | Reset the database to fresh demo data (**deletes everything**) |
| `npm run db:passwords` | Set the demo passwords from `.env.local` |

## Project structure

```
app/            Pages and server actions (one folder per page)
  login/        Login page, hidden duty roster, sign-in action
  tickets/      Tickets page and the Support Agent (aiActions.ts)
  analytics/    Analytics Agent
  assistant/    AI Assistant
lib/            Shared code: database, auth, sessions, audit, CSV, AI helper
db/             Database schema, seed data, password script
tests/          Automated tests (Vitest)
proxy.ts        Central login guard
```

## Author

**Vishnu MP**: built as a learning project in clinical trial operations, application support and secure web development.