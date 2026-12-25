# LeadTrack — Implementation Checklist

This document tracks every requirement from the Master Development Prompt phase by phase.
Legend: `[x]` Implemented & Verified | `[~]` Implemented (needs live Supabase credentials to test end-to-end) | `[ ]` Pending manual browser verification

## Phase 1: Project Initialization & Workspace Setup
- [x] Inspect empty workspace (`lead track`)
- [x] Initialize React 18 + TypeScript + Vite project
- [x] Configure Tailwind CSS (Deep forest green `#14532D`, White, Very light grey `#F4F6F5`, Emerald accent, Inter font)
- [x] Configure Vite PWA plugin, manifest, SVG icons (`192`, `512`), offline fallback HTML
- [x] Create `.env.example`, `.gitignore`, `vercel.json`

## Phase 2: Dependencies & Database Architecture (Supabase)
- [x] Install frontend, charting, form, validation, Supabase, PWA, `@types/node`, and Vitest dependencies
- [x] Create SQL migrations for `profiles`, `dos`, `agents`, `products`, `lead_sources`, `lead_stages`, `leads`, `stage_history`, `targets`, `meetings`, `visits`, `system_settings`, `lead_notes`
- [x] Add primary keys, foreign keys, indexes, constraints, validation rules
- [x] Add PostgreSQL triggers for `updated_at`, `policy_issued_at`, `last_activity_at` tracking, and team consistency validation
- [~] Implement strict Row Level Security (RLS) policies in `supabase/migrations/002_rls_policies.sql` (needs execution in live Supabase project)
- [x] Create `supabase/seed.sql` with realistic fictional demo hierarchy (no real customer/LIC data, no hardcoded passwords)

## Phase 3: Auth, Types, Services & Local Demo Mode
- [x] Define strict TypeScript domain types (`src/types/index.ts`)
- [x] Implement Zod schemas for all forms (`src/utils/validation.ts`)
- [x] Implement Supabase client (`src/lib/supabase.ts`) using ONLY anon key
- [x] Implement unified data service layer supporting live Supabase AND clearly-labeled Local Demo Mode fallback when env vars are absent
- [x] Implement AuthContext with login, logout, session handling, role-based access helpers, protected routes
- [x] Enforce RBAC scoping in both Supabase RLS SQL AND client service layer (unit tested)

## Phase 4: UI Design System & Layouts
- [x] Sidebar navigation (role-specific menu items) + collapsible mobile drawer
- [x] Top navbar with page title, action alerts popover, demo/live badge, profile dropdown, logout
- [x] Reusable UI primitives: Modal, ConfirmDialog, Toast, LoadingSkeleton, EmptyState, ErrorState, StatCard, ProgressBar, StageBadge, MeetingStatusBadge
- [x] Login page, Unauthorized page, 404 page

## Phase 5: Role-Specific Dashboards & Analytics
- [x] Master Admin Dashboard (Total DOs, Agents, Leads, Policies Issued, Lost, Conversion Rate, Team Performance table, Stage Distribution pie chart, Monthly Performance bar chart)
- [x] DO Dashboard (Total Agents, Team Leads, New, Contacted, Policies Issued, Target vs Actual, Agent Performance bars, Stale Leads, Upcoming Meetings)
- [x] Agent Dashboard (My Leads, New, Follow-ups Due, Meetings Scheduled, Proposals Submitted, Policies Issued, Monthly Target vs Actual, Recent Activities, Upcoming Follow-ups)
- [x] Zero hardcoded KPI values — all stats computed from actual records

## Phase 6: Lead Management, Kanban Pipeline & Visits
- [x] Leads list page with search, stage filter, date range filter, agent filter, source filter, archived toggle, sorting
- [x] Add / Edit Lead modal with full Zod validation (10-digit mobile, required fields, expected premium)
- [x] Lead reassignment within authorized team (DO / Master Admin)
- [x] Delete / Archive lead according to role permissions
- [x] Kanban Pipeline with 8 stages: New → Contacted → Met → Canvassing → DO Meeting → Proposal Submitted → Policy Issued → Lost
- [x] Drag-and-drop & dropdown stage change modal recording optional notes into `stage_history`
- [x] Lead Details page with customer info, full stage history timeline, visit logs, notes & activities

## Phase 7: Targets, Meetings, Stale Leads, Reports & CSV Export
- [x] Monthly Target Management (DO assigns targets, live count strictly from `Policy Issued` stage, recalculates when moved away, handles 0 target without NaN)
- [x] Meeting Management (Agent requests, DO accepts / rejects / reschedules / completes, outcomes)
- [x] Stale Lead Detection (14 days with no meaningful activity; excludes Policy Issued & Lost)
- [x] Reports page (Lead, Agent Performance, Monthly Target, Stage-wise, Conversion, Stale Lead reports) with filters
- [x] Safe CSV export (formula-injection hardened, respects role permissions)

## Phase 8: Master Admin Management & Settings
- [x] Manage Development Officers (create, edit, activate/deactivate)
- [x] Manage Agents (DO manages own team; Master Admin views/manages all)
- [x] Manage Products, Lead Sources, Lead Stages (Master Admin)
- [x] System Settings (stale threshold days, organization name, currency, fiscal year start)

## Phase 9: Responsive Design & PWA
- [x] Responsive sidebar drawer, grids, forms, and horizontally scrollable tables
- [x] Web app manifest, SVG icons (`192`, `512`), service worker (`sw.js`), SPA-safe `navigateFallback: '/index.html'`, `offline.html`, install prompt hook

## Phase 10: Testing, Build Verification & Deployment Docs
- [x] Write automated Vitest unit tests (`15/15` passing in `src/utils/__tests__/businessLogic.test.ts`)
- [x] Fix `vite.config.ts` build types (`@types/node`) and SPA `navigateFallback`
- [x] Verify `npm run typecheck`, `npm test`, and `npm run build` succeed cleanly (`dist/sw.js` & `dist/manifest.webmanifest` generated)
- [ ] Probe local preview server in browser (`npm run preview` started on port 4173; sandbox blocks loopback HTTP client probe)
- [x] Write complete `README.md`, `TESTING.md`, and Vercel/GitHub deployment setup
- [ ] Connect live Supabase credentials and run end-to-end RLS JWT tests (requires user's Supabase project)
