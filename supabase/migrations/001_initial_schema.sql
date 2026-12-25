-- =============================================================================
-- LeadTrack Database Schema — Migration 001
-- Insurance Sales Team Lead Management System (PostgreSQL / Supabase)
-- =============================================================================
-- All names, emails, and sample data are strictly fictional.
-- Never store service role keys or plaintext passwords in the database.
-- =============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. ENUMS
-- -----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('master_admin', 'do', 'agent');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE meeting_status AS ENUM ('Pending', 'Accepted', 'Rejected', 'Rescheduled', 'Completed');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- -----------------------------------------------------------------------------
-- 2. PROFILES (extends auth.users)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  phone TEXT CHECK (phone IS NULL OR phone ~ '^[6-9][0-9]{9}$'),
  role user_role NOT NULL DEFAULT 'agent',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 3. DEVELOPMENT OFFICERS (dos)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.dos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID UNIQUE REFERENCES public.profiles(id) ON DELETE SET NULL,
  do_code TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL CHECK (phone ~ '^[6-9][0-9]{9}$'),
  branch TEXT NOT NULL DEFAULT 'Central Branch',
  region TEXT NOT NULL DEFAULT 'South Region',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  joined_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 4. AGENTS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID UNIQUE REFERENCES public.profiles(id) ON DELETE SET NULL,
  do_id UUID NOT NULL REFERENCES public.dos(id) ON DELETE RESTRICT,
  agent_code TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL CHECK (phone ~ '^[6-9][0-9]{9}$'),
  city TEXT NOT NULL DEFAULT 'Bengaluru',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  joined_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 5. MASTER DATA TABLES (Products, Lead Sources, Lead Stages, System Settings)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE CHECK (char_length(trim(name)) >= 2),
  category TEXT NOT NULL DEFAULT 'Protection',
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.lead_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE CHECK (char_length(trim(name)) >= 2),
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.lead_stages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE CHECK (char_length(trim(name)) >= 2),
  sort_order INTEGER NOT NULL CHECK (sort_order >= 1),
  color TEXT NOT NULL DEFAULT '#14532D',
  is_terminal BOOLEAN NOT NULL DEFAULT FALSE,
  is_won BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.system_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  organization_name TEXT NOT NULL DEFAULT 'LeadTrack Insurance Advisory',
  stale_threshold_days INTEGER NOT NULL DEFAULT 14 CHECK (stale_threshold_days BETWEEN 1 AND 365),
  currency_symbol TEXT NOT NULL DEFAULT '₹',
  fiscal_year_start_month INTEGER NOT NULL DEFAULT 4 CHECK (fiscal_year_start_month BETWEEN 1 AND 12),
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 6. LEADS
-- -----------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS public.lead_code_seq START 1001;

CREATE TABLE IF NOT EXISTS public.leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_code TEXT NOT NULL UNIQUE DEFAULT ('LD-' || nextval('public.lead_code_seq')::TEXT),
  customer_name TEXT NOT NULL CHECK (char_length(trim(customer_name)) >= 2),
  mobile_number TEXT NOT NULL CHECK (mobile_number ~ '^[6-9][0-9]{9}$'),
  email TEXT CHECK (email IS NULL OR email = '' OR email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'),
  address TEXT,
  city_area TEXT NOT NULL CHECK (char_length(trim(city_area)) >= 2),
  occupation TEXT,
  product_interest TEXT NOT NULL,
  lead_source TEXT NOT NULL,
  expected_annual_premium NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (expected_annual_premium >= 0),
  agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE RESTRICT,
  do_id UUID NOT NULL REFERENCES public.dos(id) ON DELETE RESTRICT,
  stage TEXT NOT NULL DEFAULT 'New' CHECK (
    stage IN (
      'New', 'Contacted', 'Met', 'Canvassing',
      'DO Meeting', 'Proposal Submitted', 'Policy Issued', 'Lost'
    )
  ),
  next_follow_up_date DATE,
  notes TEXT DEFAULT '',
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  policy_issued_at TIMESTAMPTZ,
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 7. STAGE HISTORY (Audit log of every lead stage change)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.stage_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  previous_stage TEXT,
  new_stage TEXT NOT NULL,
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  changed_by_name TEXT,
  notes TEXT,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 8. CUSTOMER VISITS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  visit_date TIMESTAMPTZ NOT NULL,
  visit_notes TEXT NOT NULL CHECK (char_length(trim(visit_notes)) >= 3),
  outcome TEXT NOT NULL CHECK (char_length(trim(outcome)) >= 2),
  next_follow_up_date DATE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_by_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 9. LEAD NOTES / ACTIVITY LOG
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lead_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(trim(content)) >= 2),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_by_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 10. MONTHLY TARGETS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  do_id UUID NOT NULL REFERENCES public.dos(id) ON DELETE CASCADE,
  month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
  year INTEGER NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  target_policies INTEGER NOT NULL CHECK (target_policies >= 0),
  target_premium NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (target_premium >= 0),
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (agent_id, month, year)
);

-- -----------------------------------------------------------------------------
-- 11. MEETINGS (Agent <-> Development Officer)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.meetings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  do_id UUID NOT NULL REFERENCES public.dos(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES public.leads(id) ON DELETE SET NULL,
  purpose TEXT NOT NULL CHECK (char_length(trim(purpose)) >= 4),
  preferred_at TIMESTAMPTZ NOT NULL,
  rescheduled_at TIMESTAMPTZ,
  status meeting_status NOT NULL DEFAULT 'Pending',
  do_response_notes TEXT,
  outcome TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 12. INDEXES FOR PERFORMANCE
-- -----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_agents_do_id ON public.agents(do_id);
CREATE INDEX IF NOT EXISTS idx_leads_agent_id ON public.leads(agent_id);
CREATE INDEX IF NOT EXISTS idx_leads_do_id ON public.leads(do_id);
CREATE INDEX IF NOT EXISTS idx_leads_stage ON public.leads(stage);
CREATE INDEX IF NOT EXISTS idx_leads_source ON public.leads(lead_source);
CREATE INDEX IF NOT EXISTS idx_leads_last_activity ON public.leads(last_activity_at);
CREATE INDEX IF NOT EXISTS idx_leads_follow_up ON public.leads(next_follow_up_date);
CREATE INDEX IF NOT EXISTS idx_leads_created_at ON public.leads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_archived ON public.leads(is_archived);
CREATE INDEX IF NOT EXISTS idx_stage_history_lead_id ON public.stage_history(lead_id, changed_at DESC);
CREATE INDEX IF NOT EXISTS idx_visits_lead_id ON public.visits(lead_id, visit_date DESC);
CREATE INDEX IF NOT EXISTS idx_lead_notes_lead_id ON public.lead_notes(lead_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_targets_do_period ON public.targets(do_id, year, month);
CREATE INDEX IF NOT EXISTS idx_targets_agent_period ON public.targets(agent_id, year, month);
CREATE INDEX IF NOT EXISTS idx_meetings_do_status ON public.meetings(do_id, status, preferred_at);
CREATE INDEX IF NOT EXISTS idx_meetings_agent_id ON public.meetings(agent_id, preferred_at DESC);

-- -----------------------------------------------------------------------------
-- 13. TRIGGERS & BUSINESS LOGIC INTEGRITY
-- -----------------------------------------------------------------------------

-- Generic updated_at trigger function
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_dos_updated_at ON public.dos;
CREATE TRIGGER trg_dos_updated_at BEFORE UPDATE ON public.dos
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_agents_updated_at ON public.agents;
CREATE TRIGGER trg_agents_updated_at BEFORE UPDATE ON public.agents
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_lead_sources_updated_at ON public.lead_sources;
CREATE TRIGGER trg_lead_sources_updated_at BEFORE UPDATE ON public.lead_sources
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_lead_stages_updated_at ON public.lead_stages;
CREATE TRIGGER trg_lead_stages_updated_at BEFORE UPDATE ON public.lead_stages
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_leads_updated_at ON public.leads;
CREATE TRIGGER trg_leads_updated_at BEFORE UPDATE ON public.leads
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_targets_updated_at ON public.targets;
CREATE TRIGGER trg_targets_updated_at BEFORE UPDATE ON public.targets
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_meetings_updated_at ON public.meetings;
CREATE TRIGGER trg_meetings_updated_at BEFORE UPDATE ON public.meetings
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Ensure every lead's do_id matches its assigned agent's do_id
CREATE OR REPLACE FUNCTION public.enforce_lead_team_consistency()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_agent_do_id UUID;
BEGIN
  SELECT do_id INTO v_agent_do_id FROM public.agents WHERE id = NEW.agent_id;
  IF v_agent_do_id IS NULL THEN
    RAISE EXCEPTION 'Assigned agent does not exist.';
  END IF;
  NEW.do_id := v_agent_do_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_leads_team_consistency ON public.leads;
CREATE TRIGGER trg_leads_team_consistency BEFORE INSERT OR UPDATE OF agent_id, do_id ON public.leads
  FOR EACH ROW EXECUTE FUNCTION public.enforce_lead_team_consistency();

-- Track policy_issued_at & meaningful activity on lead updates
CREATE OR REPLACE FUNCTION public.handle_lead_activity_and_issued()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  -- Track policy_issued_at accurately so moving away from Policy Issued resets it
  IF NEW.stage = 'Policy Issued' AND (OLD.stage IS DISTINCT FROM 'Policy Issued') THEN
    NEW.policy_issued_at := COALESCE(NEW.policy_issued_at, NOW());
  ELSIF NEW.stage <> 'Policy Issued' THEN
    NEW.policy_issued_at := NULL;
  END IF;

  -- Meaningful activity: stage change, notes update, follow-up date update
  IF NEW.stage IS DISTINCT FROM OLD.stage
     OR NEW.notes IS DISTINCT FROM OLD.notes
     OR NEW.next_follow_up_date IS DISTINCT FROM OLD.next_follow_up_date THEN
    NEW.last_activity_at := NOW();
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_leads_activity_and_issued ON public.leads;
CREATE TRIGGER trg_leads_activity_and_issued BEFORE UPDATE ON public.leads
  FOR EACH ROW EXECUTE FUNCTION public.handle_lead_activity_and_issued();

-- Initialize policy_issued_at on direct insert
CREATE OR REPLACE FUNCTION public.handle_lead_insert_defaults()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.stage = 'Policy Issued' AND NEW.policy_issued_at IS NULL THEN
    NEW.policy_issued_at := NOW();
  END IF;
  NEW.last_activity_at := COALESCE(NEW.last_activity_at, NOW());
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_leads_insert_defaults ON public.leads;
CREATE TRIGGER trg_leads_insert_defaults BEFORE INSERT ON public.leads
  FOR EACH ROW EXECUTE FUNCTION public.handle_lead_insert_defaults();

-- Touch parent lead's last_activity_at and optional next_follow_up_date on visit insert
CREATE OR REPLACE FUNCTION public.handle_visit_activity()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  UPDATE public.leads
  SET
    last_activity_at = NOW(),
    next_follow_up_date = COALESCE(NEW.next_follow_up_date, next_follow_up_date)
  WHERE id = NEW.lead_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_visits_activity ON public.visits;
CREATE TRIGGER trg_visits_activity AFTER INSERT ON public.visits
  FOR EACH ROW EXECUTE FUNCTION public.handle_visit_activity();

-- Touch parent lead's last_activity_at on note insert
CREATE OR REPLACE FUNCTION public.handle_note_activity()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  UPDATE public.leads
  SET last_activity_at = NOW()
  WHERE id = NEW.lead_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lead_notes_activity ON public.lead_notes;
CREATE TRIGGER trg_lead_notes_activity AFTER INSERT ON public.lead_notes
  FOR EACH ROW EXECUTE FUNCTION public.handle_note_activity();

-- Enforce target do_id matches agent do_id
CREATE OR REPLACE FUNCTION public.enforce_target_team_consistency()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_agent_do_id UUID;
BEGIN
  SELECT do_id INTO v_agent_do_id FROM public.agents WHERE id = NEW.agent_id;
  IF v_agent_do_id IS NULL THEN
    RAISE EXCEPTION 'Target agent does not exist.';
  END IF;
  NEW.do_id := v_agent_do_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_targets_team_consistency ON public.targets;
CREATE TRIGGER trg_targets_team_consistency BEFORE INSERT OR UPDATE OF agent_id, do_id ON public.targets
  FOR EACH ROW EXECUTE FUNCTION public.enforce_target_team_consistency();

-- Enforce meeting do_id matches agent do_id
CREATE OR REPLACE FUNCTION public.enforce_meeting_team_consistency()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_agent_do_id UUID;
BEGIN
  SELECT do_id INTO v_agent_do_id FROM public.agents WHERE id = NEW.agent_id;
  IF v_agent_do_id IS NULL THEN
    RAISE EXCEPTION 'Meeting agent does not exist.';
  END IF;
  NEW.do_id := v_agent_do_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_meetings_team_consistency ON public.meetings;
CREATE TRIGGER trg_meetings_team_consistency BEFORE INSERT OR UPDATE OF agent_id, do_id ON public.meetings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_meeting_team_consistency();

-- -----------------------------------------------------------------------------
-- 14. AUTO-CALCULATED TARGET ACHIEVEMENT VIEW (no duplicate counting, no NaN)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.target_achievement_view AS
SELECT
  t.id,
  t.agent_id,
  t.do_id,
  t.month,
  t.year,
  t.target_policies,
  t.target_premium,
  COUNT(DISTINCT l.id) FILTER (
    WHERE l.stage = 'Policy Issued'
      AND l.is_archived = FALSE
      AND l.policy_issued_at IS NOT NULL
      AND EXTRACT(MONTH FROM l.policy_issued_at)::INT = t.month
      AND EXTRACT(YEAR FROM l.policy_issued_at)::INT = t.year
  ) AS policies_issued,
  COALESCE(SUM(l.expected_annual_premium) FILTER (
    WHERE l.stage = 'Policy Issued'
      AND l.is_archived = FALSE
      AND l.policy_issued_at IS NOT NULL
      AND EXTRACT(MONTH FROM l.policy_issued_at)::INT = t.month
      AND EXTRACT(YEAR FROM l.policy_issued_at)::INT = t.year
  ), 0) AS issued_premium,
  CASE
    WHEN t.target_policies > 0 THEN
      ROUND(
        (COUNT(DISTINCT l.id) FILTER (
          WHERE l.stage = 'Policy Issued'
            AND l.is_archived = FALSE
            AND l.policy_issued_at IS NOT NULL
            AND EXTRACT(MONTH FROM l.policy_issued_at)::INT = t.month
            AND EXTRACT(YEAR FROM l.policy_issued_at)::INT = t.year
        )::NUMERIC / t.target_policies::NUMERIC) * 100,
        1
      )
    ELSE 0
  END AS achievement_pct
FROM public.targets t
LEFT JOIN public.leads l ON l.agent_id = t.agent_id
GROUP BY t.id;
