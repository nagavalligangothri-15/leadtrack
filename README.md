# LeadTrack

**Lead and Target Tracking Portal for LIC Agents and Development Officers**

LeadTrack is a web-based lead and sales workflow application developed for Bluconn Internship Round 2. It provides insurance sales teams with tools to manage prospective customers, follow-ups, sales stages, monthly targets, and team meetings.

The project is a demonstration application, not an official LIC product. All bundled sample records are fictional; do not use them to store real customer or policy information.

- **Live application:** [https://leadtrack-gamma.vercel.app](https://leadtrack-gamma.vercel.app)
- **GitHub repository:** [nagavalligangothri-15/LeadTrack](https://github.com/nagavalligangothri-15/LeadTrack)

## 1. Project Introduction

LeadTrack is a single-page customer relationship management (CRM) application for tracking insurance leads from initial contact through policy issuance or closure. It supports three account roles: Master Admin, Development Officer (DO), and Agent. The frontend is built with React and TypeScript; Supabase provides authentication and the PostgreSQL data store in live mode.

## 2. Project Overview

The application presents role-scoped dashboards and workflows for leads, pipeline stages, monthly targets, meetings, and stale-lead follow-up. Master Admins can manage organization-level setup; DOs work with their assigned teams; Agents work with their own leads and activities.

LeadTrack supports two runtime modes:

- **Live Supabase mode:** Authentication and application data use the configured Supabase project.
- **Local Demo Mode:** When Supabase credentials are not configured and demo mode is not explicitly disabled, the app uses fictional seed data stored in the browser. This mode includes role switching for demonstrations and is not a substitute for production authentication or database security.

## 3. Problem Statement

Lead information, follow-up dates, sales progress, and targets can be difficult to track when maintained in separate spreadsheets or communication channels. Teams also need a clear way to see who owns each lead and to limit access to records belonging to other teams.

LeadTrack brings these workflows together in one interface and applies role-based scoping in both the application and the database.

## 4. Project Objectives

- Track leads, owners, contact details, product interest, sales stages, and follow-up dates.
- Give Agents and DOs visibility into the records appropriate to their role and team.
- Record lead activity and stage changes for review.
- Compare issued policies and actual premium with monthly targets.
- Support Agent-to-DO meeting requests and responses.
- Provide a responsive, installable web experience and include an offline status page asset.
- Keep live data access behind Supabase authentication, PostgreSQL permissions, and Row Level Security.

## 5. Technologies Used

| Area | Technologies |
| --- | --- |
| Frontend | React 18, TypeScript, Vite |
| Styling and layout | Tailwind CSS, PostCSS |
| Navigation | React Router |
| Forms and validation | React Hook Form, Zod, `@hookform/resolvers` |
| Charts and icons | Recharts, Lucide React |
| Date handling | date-fns |
| Backend and database | Supabase Auth, Supabase JavaScript client, PostgreSQL |
| Progressive Web App | `vite-plugin-pwa`, Workbox service worker |
| Tests | Vitest |
| Hosting configuration | Vercel |

## 6. System Architecture

```text
User's browser
  |
  +-- React single-page application
  |     +-- Pages, components, contexts, and protected routes
  |     +-- dataService for application data operations
  |
  +-- Supabase JavaScript client (live mode)
        +-- Supabase Auth (email and password)
        +-- PostgreSQL tables and target achievement view
              +-- Row Level Security policies
              +-- Authorized RPC functions and database triggers

Vercel serves the compiled frontend and applies SPA routing rewrites.
The PWA service worker caches application assets; its navigation behavior is described in the PWA section.
```

The browser uses the Supabase URL and public anon key in live mode. Authenticated requests carry the user's session; database policies and functions enforce authorization. The project does not include a separate application server.

## 7. Project Folder Structure

```text
.
|-- public/
|   |-- offline.html
|   |-- favicon.svg
|   `-- icons/
|       |-- icon-192.svg
|       `-- icon-512.svg
|-- src/
|   |-- components/
|   |   |-- leads/
|   |   `-- ui/
|   |-- contexts/                 # Authentication, data, and toast state
|   |-- hooks/                    # PWA install hook
|   |-- layouts/
|   |-- lib/                      # Supabase client, constants, demo data
|   |-- pages/                    # Dashboard and application screens
|   |-- routes/                   # Protected route handling
|   |-- services/                 # Data access and demo-mode behavior
|   |   `-- __tests__/
|   |-- test/                     # Test setup
|   |-- types/
|   `-- utils/                    # Validation and business calculations
|       `-- __tests__/
|-- supabase/
|   |-- migrations/               # Database schema, RLS, and hardening
|   `-- seed.sql                  # Fictional sample records
|-- .env.example
|-- package.json
|-- vite.config.ts
|-- vitest.config.ts
|-- vercel.json
|-- tailwind.config.js
`-- README.md
```

The application screens include the dashboard, leads and lead details, pipeline, targets, meetings, stale leads, reports, Agent and DO management, master data, and settings. Access to some screens depends on the signed-in role.

## 8. User Roles and Permissions

| Role | Implemented access |
| --- | --- |
| **Master Admin** | Organization-wide records; manages DOs, Agents, master data, and system settings; can access reports and manage leads and team targets. |
| **Development Officer (DO)** | Records for the assigned DO team; manages team Agents, leads, targets, and meeting responses; can access team reports. |
| **Agent** | The Agent's own leads and related activities; can create and update assigned leads, record visits and notes, manage follow-ups, view personal target progress, and create or withdraw their own pending meeting requests. |

The DO and Agent scopes come from their active profile-to-team links. Agents cannot manage team setup, archive leads, set team targets, or respond to meeting requests. Master Admin-only screens are restricted to that role.

## 9. Main Features

- Role-specific dashboard and data visibility.
- Lead creation, details, editing, assignment, archival, and restoration.
- Pipeline stages: New, Contacted, Met, Canvassing, DO Meeting, Proposal Submitted, Policy Issued, and Lost.
- Search, filters, sorting, and CSV exports for supported lists and reports.
- Follow-up dates, customer visits, lead notes, and stage history.
- Configurable stale-lead threshold (14 days by default); archived, Policy Issued, and Lost leads are not marked stale.
- Monthly policy and premium targets with progress calculations.
- Meeting requests, responses, rescheduling, and outcomes.
- Product, lead source, lead stage, Agent, DO, and system settings management where permitted.
- Responsive layouts and a PWA installation prompt when the browser supports it.

## 10. Lead Management Workflow

1. An authenticated user opens the lead form. Client-side schemas validate required fields and input formats.
2. The user enters customer details, product interest, source, expected premium, stage, and follow-up information. Agent-created leads are assigned to that Agent; a DO can assign a lead within the DO's team.
3. In live mode, `dataService` calls the `create_lead` Supabase RPC. The function checks the authenticated account and assignment scope, then inserts the lead. The database supplies the lead code from `lead_code_seq`.
4. Database triggers keep the lead's DO assignment consistent with its Agent, apply lead activity defaults, and record creation in `stage_history`.
5. Users update the lead as it progresses. Meaningful activity updates the activity timestamp; visits and notes are associated with the lead.
6. When a lead reaches Policy Issued, an actual annual premium is required. The app uses active, non-archived issued leads for target progress. Moving a lead out of Policy Issued removes it from the issued count.
7. Leads can be archived rather than physically deleted, preserving related audit and activity records.

The database's unique constraint protects `lead_code` values. **Deployment note:** `001_initial_schema.sql` starts `lead_code_seq` at 1001, while `seed.sql` inserts sample lead codes explicitly. Explicit values do not advance a PostgreSQL sequence, and the current migrations do not synchronize this sequence with existing lead codes. On a seeded or imported database, verify and synchronize the sequence before enabling live lead creation; otherwise a generated code may collide with an existing record.

## 11. Database Design and Tables

The migrations create the following tables in the `public` schema:

| Table | Purpose |
| --- | --- |
| `profiles` | Application profile and role linked to a Supabase Auth user. |
| `dos` | Development Officer details and team identity. |
| `agents` | Agent details and the assigned DO team. |
| `products` | Product catalog. |
| `lead_sources` | Lead source catalog. |
| `lead_stages` | Configurable stage labels and display properties. |
| `system_settings` | Organization settings, stale threshold, currency, and fiscal-year start month. |
| `leads` | Customer prospect details, generated code, ownership, premium, stage, and follow-up information. |
| `stage_history` | Lead stage changes and actor/timestamp information. |
| `visits` | Customer visit notes, outcomes, and optional follow-up dates. |
| `lead_notes` | Lead activity notes. |
| `targets` | Monthly Agent policy and premium targets, unique per Agent and period. |
| `meetings` | Agent/DO meeting requests, status, scheduling, and outcome. |

The schema also defines `user_role` and `meeting_status` enums, foreign keys, validation constraints, indexes, triggers, and the `target_achievement_view`. The view calculates target progress from leads and runs with caller permissions.

## 12. Supabase Integration

The Supabase client is initialized from `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. In live mode, the data service uses Supabase Auth, database queries, and RPC calls. The frontend does not use a service-role key.

Apply the SQL files in order in the Supabase SQL Editor:

1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_rls_policies.sql`
3. `supabase/migrations/003_security_atomic_leads_actual_premium.sql`
4. `supabase/migrations/004_authenticated_agents_select.sql`
5. `supabase/migrations/005_complete_authenticated_permissions.sql`
6. `supabase/migrations/006_preserve_lead_audit_and_attribution.sql`
7. `supabase/seed.sql` for fictional demonstration data, if required

Migration 003 creates a unique index on `(do_id, mobile_number)`. Before applying it to an existing database, check for duplicates:

```sql
SELECT do_id, mobile_number, COUNT(*) AS duplicate_count
FROM public.leads
GROUP BY do_id, mobile_number
HAVING COUNT(*) > 1;
```

Resolve any returned rows using the authoritative customer records before applying migration 003; do not remove records without confirming which data should be retained.

For live accounts, create users through **Supabase Dashboard → Authentication → Users**. Then adapt and run the optional profile-linking SQL block at the bottom of `supabase/seed.sql`. Update its sample email addresses and role/team mappings to match the actual Auth users and their intended profiles, DOs, and Agents. Confirm each profile role matches its linked team record. Public sign-up is not implemented in the app; manage account creation through the Supabase project.

Before using a seeded database for lead creation, follow the sequence warning in [Lead Management Workflow](#10-lead-management-workflow). The README documents this risk; it does not apply a database repair.

## 13. Authentication and Role-Based Access Control

- Live users sign in with Supabase email and password.
- An active `profiles` row with a valid role and matching DO or Agent link is required for application access.
- `AuthContext` loads the Supabase session and associated profile; protected routes redirect signed-out or unauthorized users.
- Roles are `master_admin`, `do`, and `agent`.
- Application navigation and service-layer checks limit available actions. These checks improve the user experience but are not the security boundary; PostgreSQL RLS and database functions enforce live authorization.
- Local Demo Mode uses a role selector and fictional records in browser storage. It is intended only for demonstrations.

## 14. Row Level Security (RLS)

Migration `002_rls_policies.sql` enables RLS on the application tables. Authorization helper functions resolve the active user's role, DO ID, and Agent ID. Policies scope team data to the Master Admin, the assigned DO, or the assigned Agent, according to the table and operation.

Migration `003_security_atomic_leads_actual_premium.sql` further restricts direct lead inserts and exposes the `create_lead` RPC to authenticated users. The RPC validates account and assignment rules. Other database functions and triggers enforce business rules such as role/team consistency, issued-premium requirements, lead history, and meeting ownership. Migrations `004` and `005` grant the client the table privileges it needs without replacing RLS. Migration `006` preserves lead activity and enforces creator attribution.

RLS behavior depends on applying the migrations to the correct Supabase project. The local unit tests do not prove live database policies; verify RLS in the deployed project with authenticated test accounts.

## 15. Testing and Verification Results

The following automated checks were run in the project workspace while preparing this documentation:

| Command | Result |
| --- | --- |
| `npm test` | Passed: 31 tests across 2 test files. |
| `npm run typecheck` | Passed: TypeScript reported no errors. |

The unit tests cover business calculations, stale and follow-up detection, role scoping in the demo/service layer, lead and target validation, CSV formula-injection handling, and demo workflows.

No live Supabase authentication, deployed RLS policy, database migration, production URL, or device/browser PWA installation test was performed for this documentation update.

## 16. Progressive Web App (PWA) Features

The Vite PWA plugin configures an installable web app manifest, SVG icons, an automatically updated service worker, and includes `offline.html` in the build. Workbox precaches application assets and uses `/index.html` as the navigation fallback. Although `offline.html` is included as an asset, it is not configured as that navigation fallback and is not automatically displayed when offline navigation fails. Google Fonts are cached at runtime.

Offline data editing and synchronization are **not** implemented. Live Supabase operations require an internet connection.

## 17. Mobile Installation Instructions

Use the deployed HTTPS app or a locally hosted HTTPS environment. Installation options depend on the operating system and browser.

- **Android (Chrome):** Open [LeadTrack](https://leadtrack-gamma.vercel.app). If Chrome offers installation, use the in-app **Install App** button or Chrome's **Install app** / **Add to Home screen** menu option.
- **iPhone or iPad (Safari):** Open the app, tap **Share**, then choose **Add to Home Screen** if available. Verify installation on supported iOS devices. [index.html](./index.html) currently references an SVG `apple-touch-icon`; if the installed icon does not display correctly, a compatible icon asset may be needed.

After installation, launch LeadTrack from the home-screen icon. Installing the PWA does not enable offline database synchronization.

## 18. Local Installation and Setup

Requirements: Node.js and npm versions compatible with the dependencies in `package.json`.

In Windows PowerShell:

```powershell
git clone https://github.com/nagavalligangothri-15/LeadTrack.git
Set-Location LeadTrack
npm install
Copy-Item .env.example .env
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`).

To use **Local Demo Mode**, leave the example Supabase values unchanged and keep `VITE_ENABLE_DEMO_MODE=true`. To use live Supabase, replace the URL and anon key with the values from your own Supabase project before starting the app.

## 19. Environment Variables

| Variable | Purpose |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase project URL. |
| `VITE_SUPABASE_ANON_KEY` | Supabase public anon key used by the browser client. |
| `VITE_ENABLE_DEMO_MODE` | Enables the local demo fallback when credentials are not configured. Set to `false` in production. |

The `.env.example` file contains placeholders, not working project credentials. Do not commit `.env` or put a Supabase service-role key in any `VITE_` variable or frontend file. The repository's `.gitignore` excludes local environment files.

When Supabase credentials are present, the app uses Supabase even if demo mode is enabled. When credentials are absent and demo mode is explicitly `false`, the app does not fall back to the demo account selector.

## 20. Production Deployment

The configured production URL is [https://leadtrack-gamma.vercel.app](https://leadtrack-gamma.vercel.app).

To deploy with Vercel:

1. Import the verified [GitHub repository](https://github.com/nagavalligangothri-15/LeadTrack) into Vercel.
2. Use the Vite framework preset.
3. Set the build command to `npm run build` and the output directory to `dist`.
4. Configure `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_ENABLE_DEMO_MODE=false` in the Vercel project environment.
5. Confirm that the Supabase migrations and account/profile links are set up in the intended Supabase project before testing live flows.

`vercel.json` configures SPA rewrites and response headers, including content-type sniffing protection, frame protection, and a referrer policy. It also configures service-worker caching behavior.

## 21. Future Enhancements

The following are possible future improvements and are not described as existing functionality:

- Add offline lead drafts and conflict-aware synchronization.
- Add automated integration tests against an isolated Supabase project, including RLS and RPC checks.
- Add sequence synchronization to the database deployment process for databases seeded with explicit lead codes.
- Expand accessibility and end-to-end browser testing.
- Add additional reporting and configurable workflow options based on user feedback.

## 22. Conclusion

LeadTrack brings lead tracking, follow-up activities, team targets, and meeting workflows into a responsive role-based application. Its live mode relies on Supabase authentication and PostgreSQL authorization, while Local Demo Mode supports evaluation with fictional records. Production use requires correct Supabase setup, RLS verification, and attention to the documented lead-code sequence deployment note.
