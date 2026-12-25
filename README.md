# LeadTrack — Insurance Sales Team Lead Management System

LeadTrack is a full-stack Lead Management System (CRM) built for insurance sales teams with three isolated user roles:
- **Master Admin** (organization-wide visibility, DO management, master data, system settings)
- **Admin / Development Officer (DO)** (strictly own team's agents, leads, targets, meetings, stale leads, reports)
- **Agent** (strictly own leads, visits, notes, follow-ups, personal targets, meeting requests)

> **Disclaimer:** All sample names, phone numbers, emails, and records are strictly fictional demonstration data. No real customer data, real insurer credentials, or insurer logos/branding are used.

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, React Router v6, Lucide React
- **Forms & Validation:** React Hook Form + Zod
- **Analytics:** Recharts
- **Backend / Security:** Supabase (PostgreSQL, Auth, Row Level Security)
- **PWA:** `vite-plugin-pwa` (manifest, icons, service worker, offline fallback)
- **Testing:** Vitest (unit tests for business logic, RBAC, stale detection, CSV export, validation)
- **Deployment:** GitHub + Vercel (`vercel.json` included)

---

## Project Structure

```text
src/
  components/
    leads/LeadFormModal.tsx
    ui/ConfirmDialog.tsx
    ui/Feedback.tsx
    ui/Modal.tsx
  contexts/
    AuthContext.tsx
    DataContext.tsx
    ToastContext.tsx
  hooks/
    usePWAInstall.ts
  layouts/
    AppLayout.tsx
  lib/
    constants.ts
    demoSeed.ts
    supabase.ts
  pages/
    AgentsPage.tsx
    DashboardPage.tsx
    DOsPage.tsx
    LeadDetailsPage.tsx
    LeadsPage.tsx
    LoginPage.tsx
    MasterDataPage.tsx
    MeetingsPage.tsx
    PipelinePage.tsx
    ReportsPage.tsx
    SettingsPage.tsx
    StaleLeadsPage.tsx
    SystemPages.tsx
    TargetsPage.tsx
  routes/
    ProtectedRoute.tsx
  services/
    dataService.ts
  types/
    index.ts
  utils/
    __tests__/businessLogic.test.ts
    calculations.ts
    validation.ts
supabase/
  migrations/
    001_initial_schema.sql
    002_rls_policies.sql
    003_security_atomic_leads_actual_premium.sql
    004_authenticated_agents_select.sql
    005_complete_authenticated_permissions.sql
    006_preserve_lead_audit_and_attribution.sql
  seed.sql
public/
  favicon.svg
  offline.html
  icons/
    icon-192.svg
    icon-512.svg
```

---

## Local Setup

```bash
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`.

### Running Modes

1. **Live Supabase Mode (Production):**
   Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env` (never include `SUPABASE_SERVICE_ROLE_KEY`).
   All authentication, data queries, triggers, and Row Level Security policies execute against Supabase PostgreSQL.

2. **Local Demo Mode (No Supabase Credentials Required):**
   When Supabase variables are absent (and `VITE_ENABLE_DEMO_MODE` is not `"false"`), LeadTrack starts in a clearly-labeled **Local Demo Mode** using fictional data persisted in `localStorage`. It provides a passwordless role switcher for testing Master Admin, DO 1, DO 2, Agent 1, Agent 2, and Agent 3 with the same RBAC isolation rules.

---

## Supabase Database Setup

1. Create a new project in [Supabase](https://supabase.com/).
2. In **Authentication → Settings**, disable public signups. There is no public signup flow in LeadTrack; create accounts only from the Supabase dashboard.
3. Open **SQL Editor** and execute the scripts in this order:
   1. `supabase/migrations/001_initial_schema.sql` — tables, constraints, indexes, triggers, and the initial target view
   2. `supabase/migrations/002_rls_policies.sql` — RLS helpers and base role policies
   3. `supabase/migrations/003_security_atomic_leads_actual_premium.sql` — profile/team-link validation, access hardening, atomic lead creation and stage history, same-team duplicate protection, actual-premium tracking, and meeting ownership checks
   4. `supabase/migrations/004_authenticated_agents_select.sql` — grants authenticated users the table-level SELECT permission required for the profile RLS policy's agents subquery; existing agents RLS continues to restrict visible rows
   5. `supabase/migrations/005_complete_authenticated_permissions.sql` — minimum client table privileges for authenticated requests; existing RLS policies continue to control all row access
   6. `supabase/migrations/006_preserve_lead_audit_and_attribution.sql` — prevents physical lead deletion, preserves related history, and enforces server-owned creator attribution
   7. `supabase/seed.sql` — fictional master data, DOs, agents, sample leads, targets, and meetings
4. If this is an existing database, check for team/mobile duplicates before migration 003; its unique index intentionally fails rather than silently discarding duplicate leads:
   ```sql
   SELECT do_id, mobile_number, COUNT(*)
   FROM public.leads
   GROUP BY do_id, mobile_number
   HAVING COUNT(*) > 1;
   ```
   Resolve any duplicate rows in the Supabase SQL Editor before applying migration 003. Existing issued leads without a verified actual premium remain without one; update those records with the actual value from your dummy/test data before relying on historical premium totals.
5. In **Authentication → Users**, create the fictional test users manually with passwords you manage in Supabase (never commit or share passwords):
   - `admin@leadtrack.demo`
   - `do1@leadtrack.demo`
   - `do2@leadtrack.demo`
   - `agent1@leadtrack.demo`
   - `agent2@leadtrack.demo`
   - `agent3@leadtrack.demo`
6. Run the commented profile-linking SQL block at the bottom of `supabase/seed.sql` to link `auth.users` → `public.profiles` → `public.dos` / `public.agents`. The profile role must match its linked row (`master_admin`, `do`, or `agent`); an account must not be linked to both a DO and an Agent.
7. Copy **Project URL** and **anon public key** into local `.env` and Vercel Environment Variables. Never use a service-role key in frontend configuration.

---

## Key Security & Business Rules

- **Database-level RLS:** Every table has Row Level Security enabled. DOs cannot read/write another DO's team; Agents cannot access another Agent's leads or admin tables.
- **Lead archival:** Leads are archived or restored instead of physically deleted, preserving stage history, visits, and notes.
- **No Service Role Keys in Frontend:** Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are referenced.
- **Team Consistency Triggers:** PostgreSQL triggers force `leads.do_id`, `targets.do_id`, and `meetings.do_id` to always match the assigned agent's `do_id`.
- **Same-Team Duplicate Protection:** A unique database index prevents duplicate mobile numbers within a Development Officer team, including concurrent requests; the client returns a generic duplicate message without reading another agent's notes.
- **Stage History Audit Trail:** Database triggers record every lead creation and stage change in the same transaction, including previous/new stage, the authenticated actor, and timestamp. Direct client inserts into `stage_history` are denied.
- **Actual Premium Tracking:** Expected and actual annual premium are separate. Issuing a policy requires an actual premium; moving it out of `Policy Issued` clears the active issued premium so policy and premium totals recalculate.
- **Meeting Ownership:** Database triggers ensure a meeting's linked lead belongs to that exact agent and DO team; agents can withdraw only their own pending requests.
- **Deactivation:** Inactive profiles and inactive team records are excluded by database authorization helpers. Users cannot reactivate themselves or change their own role.
- **14-Day Stale Lead Detection:** Configurable via Master Admin Settings (default 14 days). Meaningful activities (stage change, note, visit, follow-up update) refresh `last_activity_at`. `Policy Issued` and `Lost` leads are never marked stale.
- **Zero-Target Safe Calculations:** `safePercent()` prevents `NaN`/`Infinity`. Target actuals count only unique active leads currently in `Policy Issued` stage; moving a lead away automatically decrements the count.
- **CSV Formula Injection Protection:** Exported cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` are safely neutralized.

---

## Scripts

- `npm run dev` — Start Vite dev server
- `npm run typecheck` — TypeScript type check (`tsc --noEmit`)
- `npm test` — Run Vitest unit test suite
- `npm run build` — Production build + PWA service worker generation
- `npm run preview` — Preview production build locally

---

## Vercel Deployment

1. Push this repository to GitHub (`.env` is gitignored).
2. Import the repository into **Vercel**.
3. Framework preset: **Vite** (`npm run build`, output directory `dist`).
4. Add Environment Variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_ENABLE_DEMO_MODE` = `false` (required for production; missing Supabase configuration fails closed instead of using demo authentication)
5. Deploy! `vercel.json` handles SPA routing rewrites, security headers, and service worker caching.

---

## PWA Notes

LeadTrack includes a Web App Manifest, SVG app icons (`192x192`, `512x512`), an install prompt button when supported by the browser, and an offline fallback page (`offline.html`). **Full offline data synchronization is not implemented in this version** — live database sync requires an active internet connection.
