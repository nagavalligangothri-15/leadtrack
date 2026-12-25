-- LeadTrack hardening and business-rule migration.
-- Apply after 001_initial_schema.sql and 002_rls_policies.sql.

ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS actual_annual_premium NUMERIC(12, 2);

ALTER TABLE public.leads
  DROP CONSTRAINT IF EXISTS leads_issued_requires_actual_premium;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.leads'::regclass
      AND conname = 'leads_actual_annual_premium_range'
  ) THEN
    ALTER TABLE public.leads
      ADD CONSTRAINT leads_actual_annual_premium_range
      CHECK (actual_annual_premium IS NULL OR actual_annual_premium BETWEEN 0 AND 50000000)
      NOT VALID;
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_leads_unique_do_mobile
  ON public.leads (do_id, mobile_number);

CREATE OR REPLACE FUNCTION public.validate_profile_role_link()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, pg_temp
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND auth.uid() = NEW.id
     AND (NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active) THEN
    RAISE EXCEPTION 'Users cannot change their own role or account status.'
      USING ERRCODE = '42501';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.id::TEXT, 0));

  IF EXISTS (SELECT 1 FROM public.dos d WHERE d.profile_id = NEW.id)
     AND NEW.role <> 'do' THEN
    RAISE EXCEPTION 'A Development Officer profile must have the DO role.'
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (SELECT 1 FROM public.agents a WHERE a.profile_id = NEW.id)
     AND NEW.role <> 'agent' THEN
    RAISE EXCEPTION 'An Agent profile must have the Agent role.'
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (SELECT 1 FROM public.dos d WHERE d.profile_id = NEW.id)
     AND EXISTS (SELECT 1 FROM public.agents a WHERE a.profile_id = NEW.id) THEN
    RAISE EXCEPTION 'A profile cannot be linked to both a DO and an Agent.'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_validate_role_link ON public.profiles;
CREATE TRIGGER trg_profiles_validate_role_link
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.validate_profile_role_link();

CREATE OR REPLACE FUNCTION public.validate_team_profile_link()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, pg_temp
AS $$
DECLARE
  v_role public.user_role;
BEGIN
  IF NEW.profile_id IS NULL THEN
    RETURN NEW;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.profile_id::TEXT, 0));

  IF TG_TABLE_NAME = 'agents'
     AND public.current_user_role() = 'do'
     AND (
       TG_OP = 'INSERT'
       OR (TG_OP = 'UPDATE' AND NEW.profile_id IS DISTINCT FROM OLD.profile_id)
     ) THEN
    RAISE EXCEPTION 'Only Master Admin can link an Agent to an authentication profile.'
      USING ERRCODE = '42501';
  END IF;

  SELECT p.role INTO v_role
  FROM public.profiles p
  WHERE p.id = NEW.profile_id;

  IF v_role IS NULL THEN
    RAISE EXCEPTION 'Linked profile does not exist.'
      USING ERRCODE = '23503';
  END IF;

  IF TG_TABLE_NAME = 'dos' AND v_role <> 'do' THEN
    RAISE EXCEPTION 'A DO record can only link to a Development Officer profile.'
      USING ERRCODE = '23514';
  END IF;

  IF TG_TABLE_NAME = 'agents' AND v_role <> 'agent' THEN
    RAISE EXCEPTION 'An Agent record can only link to an Agent profile.'
      USING ERRCODE = '23514';
  END IF;

  IF TG_TABLE_NAME = 'dos'
     AND EXISTS (SELECT 1 FROM public.agents a WHERE a.profile_id = NEW.profile_id) THEN
    RAISE EXCEPTION 'A profile cannot be linked to both a DO and an Agent.'
      USING ERRCODE = '23514';
  END IF;

  IF TG_TABLE_NAME = 'agents'
     AND EXISTS (SELECT 1 FROM public.dos d WHERE d.profile_id = NEW.profile_id) THEN
    RAISE EXCEPTION 'A profile cannot be linked to both a DO and an Agent.'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_dos_validate_profile_link ON public.dos;
CREATE TRIGGER trg_dos_validate_profile_link
  BEFORE INSERT OR UPDATE OF profile_id ON public.dos
  FOR EACH ROW EXECUTE FUNCTION public.validate_team_profile_link();

DROP TRIGGER IF EXISTS trg_agents_validate_profile_link ON public.agents;
CREATE TRIGGER trg_agents_validate_profile_link
  BEFORE INSERT OR UPDATE OF profile_id ON public.agents
  FOR EACH ROW EXECUTE FUNCTION public.validate_team_profile_link();

CREATE OR REPLACE FUNCTION public.record_lead_stage_history()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, pg_temp
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_actor_name TEXT;
BEGIN
  IF TG_OP = 'INSERT' OR NEW.stage IS DISTINCT FROM OLD.stage THEN
    SELECT p.full_name INTO v_actor_name
    FROM public.profiles p
    WHERE p.id = v_actor_id;

    INSERT INTO public.stage_history (
      lead_id,
      previous_stage,
      new_stage,
      changed_by,
      changed_by_name,
      notes
    )
    VALUES (
      NEW.id,
      CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE OLD.stage END,
      NEW.stage,
      v_actor_id,
      v_actor_name,
      CASE
        WHEN TG_OP = 'INSERT' THEN 'Lead created.'
        ELSE NULLIF(current_setting('leadtrack.stage_change_notes', TRUE), '')
      END
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_leads_record_stage_history ON public.leads;
CREATE TRIGGER trg_leads_record_stage_history
  AFTER INSERT OR UPDATE OF stage ON public.leads
  FOR EACH ROW EXECUTE FUNCTION public.record_lead_stage_history();

CREATE OR REPLACE FUNCTION public.change_lead_stage(
  p_lead_id UUID,
  p_new_stage TEXT,
  p_notes TEXT,
  p_actual_annual_premium NUMERIC
)
RETURNS public.leads
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_lead public.leads%ROWTYPE;
BEGIN
  PERFORM set_config('leadtrack.stage_change_notes', COALESCE(p_notes, ''), TRUE);

  UPDATE public.leads
  SET stage = p_new_stage,
      actual_annual_premium = p_actual_annual_premium
  WHERE id = p_lead_id
  RETURNING * INTO v_lead;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lead not found or access denied.'
      USING ERRCODE = '42501';
  END IF;

  RETURN v_lead;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_lead_insert_defaults()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.stage = 'Policy Issued' THEN
    NEW.policy_issued_at := COALESCE(NEW.policy_issued_at, NOW());
  ELSE
    NEW.policy_issued_at := NULL;
    NEW.actual_annual_premium := NULL;
  END IF;
  NEW.last_activity_at := COALESCE(NEW.last_activity_at, NOW());
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_lead_activity_and_issued()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.stage = 'Policy Issued' AND OLD.stage IS DISTINCT FROM 'Policy Issued' THEN
    NEW.policy_issued_at := COALESCE(NEW.policy_issued_at, NOW());
  ELSIF NEW.stage <> 'Policy Issued' THEN
    NEW.policy_issued_at := NULL;
    NEW.actual_annual_premium := NULL;
  END IF;

  IF NEW.stage IS DISTINCT FROM OLD.stage
     OR NEW.notes IS DISTINCT FROM OLD.notes
     OR NEW.next_follow_up_date IS DISTINCT FROM OLD.next_follow_up_date THEN
    NEW.last_activity_at := NOW();
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.require_actual_premium_on_issue()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.stage <> 'Policy Issued' THEN
    NEW.actual_annual_premium := NULL;
  ELSIF TG_OP = 'INSERT' THEN
    IF NEW.actual_annual_premium IS NULL THEN
      RAISE EXCEPTION 'Enter the actual annual premium when issuing a policy.'
        USING ERRCODE = '23514';
    END IF;
  ELSIF (OLD.stage IS DISTINCT FROM 'Policy Issued'
         OR NEW.actual_annual_premium IS DISTINCT FROM OLD.actual_annual_premium)
        AND NEW.actual_annual_premium IS NULL THEN
    RAISE EXCEPTION 'Enter the actual annual premium when issuing a policy.'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_leads_actual_premium_required ON public.leads;
CREATE TRIGGER trg_leads_actual_premium_required
  BEFORE INSERT OR UPDATE OF stage, actual_annual_premium ON public.leads
  FOR EACH ROW EXECUTE FUNCTION public.require_actual_premium_on_issue();

CREATE OR REPLACE FUNCTION public.create_lead(
  p_customer_name TEXT,
  p_mobile_number TEXT,
  p_email TEXT,
  p_address TEXT,
  p_city_area TEXT,
  p_occupation TEXT,
  p_product_interest TEXT,
  p_lead_source TEXT,
  p_expected_annual_premium NUMERIC,
  p_actual_annual_premium NUMERIC,
  p_agent_id UUID,
  p_stage TEXT,
  p_next_follow_up_date DATE,
  p_notes TEXT
)
RETURNS public.leads
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, pg_temp
AS $$
DECLARE
  v_role public.user_role := public.current_user_role();
  v_do_id UUID := public.current_user_do_id();
  v_agent_id UUID := public.current_user_agent_id();
  v_agent public.agents%ROWTYPE;
  v_lead public.leads%ROWTYPE;
BEGIN
  IF v_role IS NULL THEN
    RAISE EXCEPTION 'An active authenticated account is required.'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_agent
  FROM public.agents
  WHERE id = p_agent_id AND is_active = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Assigned agent not found or inactive.'
      USING ERRCODE = '42501';
  END IF;

  IF v_role = 'do' AND (v_do_id IS NULL OR v_agent.do_id IS DISTINCT FROM v_do_id) THEN
    RAISE EXCEPTION 'Cannot create a lead for another DO team.'
      USING ERRCODE = '42501';
  ELSIF v_role = 'agent' AND (v_agent_id IS NULL OR v_agent.id IS DISTINCT FROM v_agent_id) THEN
    RAISE EXCEPTION 'Agents can only create leads assigned to themselves.'
      USING ERRCODE = '42501';
  END IF;

  IF p_stage = 'Policy Issued' AND p_actual_annual_premium IS NULL THEN
    RAISE EXCEPTION 'Enter the actual annual premium when issuing a policy.'
      USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.leads (
    customer_name,
    mobile_number,
    email,
    address,
    city_area,
    occupation,
    product_interest,
    lead_source,
    expected_annual_premium,
    actual_annual_premium,
    agent_id,
    do_id,
    stage,
    next_follow_up_date,
    notes,
    created_by
  )
  VALUES (
    p_customer_name,
    p_mobile_number,
    p_email,
    p_address,
    p_city_area,
    p_occupation,
    p_product_interest,
    p_lead_source,
    p_expected_annual_premium,
    p_actual_annual_premium,
    v_agent.id,
    v_agent.do_id,
    p_stage,
    p_next_follow_up_date,
    p_notes,
    auth.uid()
  )
  RETURNING * INTO v_lead;

  RETURN v_lead;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_meeting_lead_owner()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, pg_temp
AS $$
DECLARE
  v_lead_agent_id UUID;
  v_lead_do_id UUID;
BEGIN
  IF NEW.lead_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT l.agent_id, l.do_id INTO v_lead_agent_id, v_lead_do_id
  FROM public.leads l
  WHERE l.id = NEW.lead_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Related lead does not exist.'
      USING ERRCODE = '23503';
  END IF;

  IF v_lead_agent_id <> NEW.agent_id OR v_lead_do_id <> NEW.do_id THEN
    RAISE EXCEPTION 'Meeting must be linked to a lead owned by the same agent and DO team.'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_meetings_validate_lead_owner ON public.meetings;
CREATE TRIGGER trg_meetings_validate_lead_owner
  BEFORE INSERT OR UPDATE OF agent_id, do_id, lead_id ON public.meetings
  FOR EACH ROW EXECUTE FUNCTION public.validate_meeting_lead_owner();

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
  COALESCE(SUM(l.actual_annual_premium) FILTER (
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
  END AS achievement_pct,
  CASE
    WHEN t.target_premium > 0 THEN
      ROUND(
        (COALESCE(SUM(l.actual_annual_premium) FILTER (
          WHERE l.stage = 'Policy Issued'
            AND l.is_archived = FALSE
            AND l.policy_issued_at IS NOT NULL
            AND EXTRACT(MONTH FROM l.policy_issued_at)::INT = t.month
            AND EXTRACT(YEAR FROM l.policy_issued_at)::INT = t.year
        ), 0)::NUMERIC / t.target_premium::NUMERIC) * 100,
        1
      )
    ELSE 0
  END AS premium_achievement_pct
FROM public.targets t
LEFT JOIN public.leads l ON l.agent_id = t.agent_id
GROUP BY t.id;

ALTER VIEW public.target_achievement_view SET (security_invoker = on);

-- Inactive/unlinked users resolve to NULL here, causing all scoped RLS checks to deny access.
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, pg_temp
AS $$
  SELECT p.role
  FROM public.profiles p
  WHERE p.id = auth.uid() AND p.is_active = TRUE;
$$;

DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT USING (
    (id = auth.uid() AND is_active = TRUE)
    OR public.current_user_role() = 'master_admin'
    OR (
      public.current_user_role() = 'do'
      AND id IN (SELECT profile_id FROM public.agents WHERE do_id = public.current_user_do_id())
    )
  );

DROP POLICY IF EXISTS profiles_self_update ON public.profiles;
CREATE POLICY profiles_self_update ON public.profiles
  FOR UPDATE USING (id = auth.uid() AND is_active = TRUE)
  WITH CHECK (
    id = auth.uid()
    AND is_active = TRUE
    AND role = public.current_user_role()
  );

DROP POLICY IF EXISTS products_read ON public.products;
CREATE POLICY products_read ON public.products
  FOR SELECT TO authenticated USING (public.current_user_role() IS NOT NULL);

DROP POLICY IF EXISTS lead_sources_read ON public.lead_sources;
CREATE POLICY lead_sources_read ON public.lead_sources
  FOR SELECT TO authenticated USING (public.current_user_role() IS NOT NULL);

DROP POLICY IF EXISTS lead_stages_read ON public.lead_stages;
CREATE POLICY lead_stages_read ON public.lead_stages
  FOR SELECT TO authenticated USING (public.current_user_role() IS NOT NULL);

DROP POLICY IF EXISTS system_settings_read ON public.system_settings;
CREATE POLICY system_settings_read ON public.system_settings
  FOR SELECT TO authenticated USING (public.current_user_role() IS NOT NULL);

DROP POLICY IF EXISTS leads_insert ON public.leads;
CREATE POLICY leads_insert ON public.leads
  FOR INSERT WITH CHECK (FALSE);

DROP POLICY IF EXISTS stage_history_insert ON public.stage_history;
DROP POLICY IF EXISTS stage_history_admin_delete ON public.stage_history;

DROP POLICY IF EXISTS meetings_delete ON public.meetings;
CREATE POLICY meetings_delete ON public.meetings
  FOR DELETE USING (
    public.current_user_role() = 'master_admin'
    OR (public.current_user_role() = 'do' AND do_id = public.current_user_do_id())
    OR (
      public.current_user_role() = 'agent'
      AND agent_id = public.current_user_agent_id()
      AND status = 'Pending'
    )
  );

REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.current_user_do_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.current_user_agent_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_access_lead(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_do_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_agent_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_access_lead(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.create_lead(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, NUMERIC, UUID, TEXT, DATE, TEXT
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_lead(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, NUMERIC, UUID, TEXT, DATE, TEXT
) TO authenticated;
REVOKE ALL ON FUNCTION public.change_lead_stage(UUID, TEXT, TEXT, NUMERIC) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.change_lead_stage(UUID, TEXT, TEXT, NUMERIC) TO authenticated;

REVOKE ALL ON FUNCTION public.validate_profile_role_link() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.validate_team_profile_link() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_lead_stage_history() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.validate_meeting_lead_owner() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.require_actual_premium_on_issue() FROM PUBLIC, anon, authenticated;
