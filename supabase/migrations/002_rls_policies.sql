-- =============================================================================
-- LeadTrack Row Level Security (RLS) Policies — Migration 002
-- =============================================================================
-- Enforces strict database-level authorization:
--   - Master Admin: Full access to authorized organization-wide records
--   - DO (Admin):   ONLY their own team's agents, leads, history, targets, meetings, visits, notes
--   - Agent:        ONLY their own leads, history, visits, notes, meetings, and read-only targets
-- =============================================================================

-- -----------------------------------------------------------------------------
-- SECURITY DEFINER HELPERS (avoids recursive RLS evaluation)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() AND is_active = TRUE;
$$;

CREATE OR REPLACE FUNCTION public.current_user_do_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.dos WHERE profile_id = auth.uid() AND is_active = TRUE;
$$;

CREATE OR REPLACE FUNCTION public.current_user_agent_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.agents WHERE profile_id = auth.uid() AND is_active = TRUE;
$$;

-- Helper: check if the current user can access a specific lead
CREATE OR REPLACE FUNCTION public.can_access_lead(p_lead_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.leads l
    WHERE l.id = p_lead_id
      AND (
        public.current_user_role() = 'master_admin'
        OR (public.current_user_role() = 'do' AND l.do_id = public.current_user_do_id())
        OR (public.current_user_role() = 'agent' AND l.agent_id = public.current_user_agent_id())
      )
  );
$$;

-- -----------------------------------------------------------------------------
-- ENABLE RLS ON ALL TABLES
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stage_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meetings ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- PROFILES POLICIES
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT USING (
    id = auth.uid()
    OR public.current_user_role() = 'master_admin'
    OR (
      public.current_user_role() = 'do'
      AND id IN (SELECT profile_id FROM public.agents WHERE do_id = public.current_user_do_id())
    )
  );

DROP POLICY IF EXISTS profiles_admin_write ON public.profiles;
CREATE POLICY profiles_admin_write ON public.profiles
  FOR ALL USING (public.current_user_role() = 'master_admin')
  WITH CHECK (public.current_user_role() = 'master_admin');

-- Users can update their own non-role fields
DROP POLICY IF EXISTS profiles_self_update ON public.profiles;
CREATE POLICY profiles_self_update ON public.profiles
  FOR UPDATE USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid()));

-- -----------------------------------------------------------------------------
-- DEVELOPMENT OFFICERS (dos) POLICIES
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS dos_select ON public.dos;
CREATE POLICY dos_select ON public.dos
  FOR SELECT USING (
    public.current_user_role() = 'master_admin'
    OR (public.current_user_role() = 'do' AND id = public.current_user_do_id())
    OR (
      public.current_user_role() = 'agent'
      AND id = (SELECT do_id FROM public.agents WHERE id = public.current_user_agent_id())
    )
  );

DROP POLICY IF EXISTS dos_admin_insert ON public.dos;
CREATE POLICY dos_admin_insert ON public.dos
  FOR INSERT WITH CHECK (public.current_user_role() = 'master_admin');

DROP POLICY IF EXISTS dos_admin_update ON public.dos;
CREATE POLICY dos_admin_update ON public.dos
  FOR UPDATE USING (public.current_user_role() = 'master_admin')
  WITH CHECK (public.current_user_role() = 'master_admin');

DROP POLICY IF EXISTS dos_admin_delete ON public.dos;
CREATE POLICY dos_admin_delete ON public.dos
  FOR DELETE USING (public.current_user_role() = 'master_admin');

-- -----------------------------------------------------------------------------
-- AGENTS POLICIES
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS agents_select ON public.agents;
CREATE POLICY agents_select ON public.agents
  FOR SELECT USING (
    public.current_user_role() = 'master_admin'
    OR (public.current_user_role() = 'do' AND do_id = public.current_user_do_id())
    OR (public.current_user_role() = 'agent' AND id = public.current_user_agent_id())
  );

DROP POLICY IF EXISTS agents_insert ON public.agents;
CREATE POLICY agents_insert ON public.agents
  FOR INSERT WITH CHECK (
    public.current_user_role() = 'master_admin'
    OR (public.current_user_role() = 'do' AND do_id = public.current_user_do_id())
  );

DROP POLICY IF EXISTS agents_update ON public.agents;
CREATE POLICY agents_update ON public.agents
  FOR UPDATE USING (
    public.current_user_role() = 'master_admin'
    OR (public.current_user_role() = 'do' AND do_id = public.current_user_do_id())
  )
  WITH CHECK (
    public.current_user_role() = 'master_admin'
    OR (public.current_user_role() = 'do' AND do_id = public.current_user_do_id())
  );

DROP POLICY IF EXISTS agents_delete ON public.agents;
CREATE POLICY agents_delete ON public.agents
  FOR DELETE USING (public.current_user_role() = 'master_admin');

-- -----------------------------------------------------------------------------
-- MASTER DATA POLICIES (read for all authenticated, write for Master Admin only)
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS products_read ON public.products;
CREATE POLICY products_read ON public.products FOR SELECT TO authenticated USING (TRUE);
DROP POLICY IF EXISTS products_admin_write ON public.products;
CREATE POLICY products_admin_write ON public.products FOR ALL
  USING (public.current_user_role() = 'master_admin')
  WITH CHECK (public.current_user_role() = 'master_admin');

DROP POLICY IF EXISTS lead_sources_read ON public.lead_sources;
CREATE POLICY lead_sources_read ON public.lead_sources FOR SELECT TO authenticated USING (TRUE);
DROP POLICY IF EXISTS lead_sources_admin_write ON public.lead_sources;
CREATE POLICY lead_sources_admin_write ON public.lead_sources FOR ALL
  USING (public.current_user_role() = 'master_admin')
  WITH CHECK (public.current_user_role() = 'master_admin');

DROP POLICY IF EXISTS lead_stages_read ON public.lead_stages;
CREATE POLICY lead_stages_read ON public.lead_stages FOR SELECT TO authenticated USING (TRUE);
DROP POLICY IF EXISTS lead_stages_admin_write ON public.lead_stages;
CREATE POLICY lead_stages_admin_write ON public.lead_stages FOR ALL
  USING (public.current_user_role() = 'master_admin')
  WITH CHECK (public.current_user_role() = 'master_admin');

DROP POLICY IF EXISTS system_settings_read ON public.system_settings;
CREATE POLICY system_settings_read ON public.system_settings FOR SELECT TO authenticated USING (TRUE);
DROP POLICY IF EXISTS system_settings_admin_write ON public.system_settings;
CREATE POLICY system_settings_admin_write ON public.system_settings FOR ALL
  USING (public.current_user_role() = 'master_admin')
  WITH CHECK (public.current_user_role() = 'master_admin');

-- -----------------------------------------------------------------------------
-- LEADS POLICIES (Strict Team & Owner Isolation)
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS leads_select ON public.leads;
CREATE POLICY leads_select ON public.leads
  FOR SELECT USING (
    public.current_user_role() = 'master_admin'
    OR (public.current_user_role() = 'do' AND do_id = public.current_user_do_id())
    OR (public.current_user_role() = 'agent' AND agent_id = public.current_user_agent_id())
  );

DROP POLICY IF EXISTS leads_insert ON public.leads;
CREATE POLICY leads_insert ON public.leads
  FOR INSERT WITH CHECK (
    public.current_user_role() = 'master_admin'
    OR (public.current_user_role() = 'do' AND do_id = public.current_user_do_id())
    OR (public.current_user_role() = 'agent' AND agent_id = public.current_user_agent_id())
  );

DROP POLICY IF EXISTS leads_update ON public.leads;
CREATE POLICY leads_update ON public.leads
  FOR UPDATE USING (
    public.current_user_role() = 'master_admin'
    OR (public.current_user_role() = 'do' AND do_id = public.current_user_do_id())
    OR (public.current_user_role() = 'agent' AND agent_id = public.current_user_agent_id())
  )
  WITH CHECK (
    public.current_user_role() = 'master_admin'
    OR (public.current_user_role() = 'do' AND do_id = public.current_user_do_id())
    OR (public.current_user_role() = 'agent' AND agent_id = public.current_user_agent_id())
  );

DROP POLICY IF EXISTS leads_delete ON public.leads;
CREATE POLICY leads_delete ON public.leads
  FOR DELETE USING (
    public.current_user_role() = 'master_admin'
    OR (public.current_user_role() = 'do' AND do_id = public.current_user_do_id())
  );

-- -----------------------------------------------------------------------------
-- STAGE HISTORY POLICIES
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS stage_history_select ON public.stage_history;
CREATE POLICY stage_history_select ON public.stage_history
  FOR SELECT USING (public.can_access_lead(lead_id));

DROP POLICY IF EXISTS stage_history_insert ON public.stage_history;
CREATE POLICY stage_history_insert ON public.stage_history
  FOR INSERT WITH CHECK (public.can_access_lead(lead_id));

-- Immutable audit trail: no update/delete allowed except Master Admin
DROP POLICY IF EXISTS stage_history_admin_delete ON public.stage_history;
CREATE POLICY stage_history_admin_delete ON public.stage_history
  FOR DELETE USING (public.current_user_role() = 'master_admin');

-- -----------------------------------------------------------------------------
-- VISITS POLICIES
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS visits_select ON public.visits;
CREATE POLICY visits_select ON public.visits
  FOR SELECT USING (public.can_access_lead(lead_id));

DROP POLICY IF EXISTS visits_insert ON public.visits;
CREATE POLICY visits_insert ON public.visits
  FOR INSERT WITH CHECK (public.can_access_lead(lead_id));

DROP POLICY IF EXISTS visits_update ON public.visits;
CREATE POLICY visits_update ON public.visits
  FOR UPDATE USING (
    public.current_user_role() = 'master_admin'
    OR (public.can_access_lead(lead_id) AND created_by = auth.uid())
  );

DROP POLICY IF EXISTS visits_delete ON public.visits;
CREATE POLICY visits_delete ON public.visits
  FOR DELETE USING (
    public.current_user_role() = 'master_admin'
    OR (public.current_user_role() = 'do' AND public.can_access_lead(lead_id))
  );

-- -----------------------------------------------------------------------------
-- LEAD NOTES POLICIES
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS lead_notes_select ON public.lead_notes;
CREATE POLICY lead_notes_select ON public.lead_notes
  FOR SELECT USING (public.can_access_lead(lead_id));

DROP POLICY IF EXISTS lead_notes_insert ON public.lead_notes;
CREATE POLICY lead_notes_insert ON public.lead_notes
  FOR INSERT WITH CHECK (public.can_access_lead(lead_id));

DROP POLICY IF EXISTS lead_notes_delete ON public.lead_notes;
CREATE POLICY lead_notes_delete ON public.lead_notes
  FOR DELETE USING (
    public.current_user_role() = 'master_admin'
    OR (public.can_access_lead(lead_id) AND created_by = auth.uid())
  );

-- -----------------------------------------------------------------------------
-- TARGETS POLICIES
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS targets_select ON public.targets;
CREATE POLICY targets_select ON public.targets
  FOR SELECT USING (
    public.current_user_role() = 'master_admin'
    OR (public.current_user_role() = 'do' AND do_id = public.current_user_do_id())
    OR (public.current_user_role() = 'agent' AND agent_id = public.current_user_agent_id())
  );

DROP POLICY IF EXISTS targets_insert ON public.targets;
CREATE POLICY targets_insert ON public.targets
  FOR INSERT WITH CHECK (
    public.current_user_role() = 'master_admin'
    OR (public.current_user_role() = 'do' AND do_id = public.current_user_do_id())
  );

DROP POLICY IF EXISTS targets_update ON public.targets;
CREATE POLICY targets_update ON public.targets
  FOR UPDATE USING (
    public.current_user_role() = 'master_admin'
    OR (public.current_user_role() = 'do' AND do_id = public.current_user_do_id())
  )
  WITH CHECK (
    public.current_user_role() = 'master_admin'
    OR (public.current_user_role() = 'do' AND do_id = public.current_user_do_id())
  );

DROP POLICY IF EXISTS targets_delete ON public.targets;
CREATE POLICY targets_delete ON public.targets
  FOR DELETE USING (
    public.current_user_role() = 'master_admin'
    OR (public.current_user_role() = 'do' AND do_id = public.current_user_do_id())
  );

-- -----------------------------------------------------------------------------
-- MEETINGS POLICIES
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS meetings_select ON public.meetings;
CREATE POLICY meetings_select ON public.meetings
  FOR SELECT USING (
    public.current_user_role() = 'master_admin'
    OR (public.current_user_role() = 'do' AND do_id = public.current_user_do_id())
    OR (public.current_user_role() = 'agent' AND agent_id = public.current_user_agent_id())
  );

DROP POLICY IF EXISTS meetings_insert ON public.meetings;
CREATE POLICY meetings_insert ON public.meetings
  FOR INSERT WITH CHECK (
    public.current_user_role() = 'master_admin'
    OR (public.current_user_role() = 'agent' AND agent_id = public.current_user_agent_id())
    OR (public.current_user_role() = 'do' AND do_id = public.current_user_do_id())
  );

DROP POLICY IF EXISTS meetings_update ON public.meetings;
CREATE POLICY meetings_update ON public.meetings
  FOR UPDATE USING (
    public.current_user_role() = 'master_admin'
    OR (public.current_user_role() = 'do' AND do_id = public.current_user_do_id())
    OR (public.current_user_role() = 'agent' AND agent_id = public.current_user_agent_id() AND status = 'Pending')
  )
  WITH CHECK (
    public.current_user_role() = 'master_admin'
    OR (public.current_user_role() = 'do' AND do_id = public.current_user_do_id())
    OR (public.current_user_role() = 'agent' AND agent_id = public.current_user_agent_id() AND status = 'Pending')
  );

DROP POLICY IF EXISTS meetings_delete ON public.meetings;
CREATE POLICY meetings_delete ON public.meetings
  FOR DELETE USING (
    public.current_user_role() = 'master_admin'
    OR (public.current_user_role() = 'do' AND do_id = public.current_user_do_id())
  );

-- Views run with caller's permissions in Postgres 15+ when security_invoker is set
ALTER VIEW public.target_achievement_view SET (security_invoker = on);
