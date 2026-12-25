-- Preserve lead activity and enforce database-owned creator attribution.

ALTER TABLE public.stage_history
  DROP CONSTRAINT IF EXISTS stage_history_lead_id_fkey;
ALTER TABLE public.stage_history
  ADD CONSTRAINT stage_history_lead_id_fkey
  FOREIGN KEY (lead_id) REFERENCES public.leads(id) ON DELETE RESTRICT;

ALTER TABLE public.visits
  DROP CONSTRAINT IF EXISTS visits_lead_id_fkey;
ALTER TABLE public.visits
  ADD CONSTRAINT visits_lead_id_fkey
  FOREIGN KEY (lead_id) REFERENCES public.leads(id) ON DELETE RESTRICT;

ALTER TABLE public.lead_notes
  DROP CONSTRAINT IF EXISTS lead_notes_lead_id_fkey;
ALTER TABLE public.lead_notes
  ADD CONSTRAINT lead_notes_lead_id_fkey
  FOREIGN KEY (lead_id) REFERENCES public.leads(id) ON DELETE RESTRICT;

REVOKE DELETE ON TABLE public.leads FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS leads_delete ON public.leads;

CREATE OR REPLACE FUNCTION public.enforce_lead_creator_attribution()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, auth, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL THEN
      NEW.created_by := auth.uid();
    END IF;
  ELSIF NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'Lead creator attribution cannot be changed.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_leads_enforce_creator_attribution ON public.leads;
CREATE TRIGGER trg_leads_enforce_creator_attribution
  BEFORE INSERT OR UPDATE OF created_by ON public.leads
  FOR EACH ROW EXECUTE FUNCTION public.enforce_lead_creator_attribution();

CREATE OR REPLACE FUNCTION public.enforce_activity_creator_attribution()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, pg_temp
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_actor_name TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF v_actor_id IS NOT NULL THEN
      SELECT p.full_name INTO v_actor_name
      FROM public.profiles p
      WHERE p.id = v_actor_id AND p.is_active = TRUE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'An active authenticated profile is required.'
          USING ERRCODE = '42501';
      END IF;

      NEW.created_by := v_actor_id;
      NEW.created_by_name := v_actor_name;
    END IF;
  ELSIF NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_by_name IS DISTINCT FROM OLD.created_by_name THEN
    RAISE EXCEPTION 'Activity creator attribution cannot be changed.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_visits_enforce_creator_attribution ON public.visits;
CREATE TRIGGER trg_visits_enforce_creator_attribution
  BEFORE INSERT OR UPDATE OF created_by, created_by_name ON public.visits
  FOR EACH ROW EXECUTE FUNCTION public.enforce_activity_creator_attribution();

DROP TRIGGER IF EXISTS trg_lead_notes_enforce_creator_attribution ON public.lead_notes;
CREATE TRIGGER trg_lead_notes_enforce_creator_attribution
  BEFORE INSERT OR UPDATE OF created_by, created_by_name ON public.lead_notes
  FOR EACH ROW EXECUTE FUNCTION public.enforce_activity_creator_attribution();

CREATE OR REPLACE FUNCTION public.enforce_lead_archive_permission()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_role public.user_role := public.current_user_role();
BEGIN
  IF NEW.is_archived IS DISTINCT FROM OLD.is_archived
     AND v_role IS DISTINCT FROM 'master_admin'::public.user_role
     AND v_role IS DISTINCT FROM 'do'::public.user_role THEN
    RAISE EXCEPTION 'Only Master Admin or the assigned Development Officer can archive or restore leads.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_leads_enforce_archive_permission ON public.leads;
CREATE TRIGGER trg_leads_enforce_archive_permission
  BEFORE UPDATE OF is_archived ON public.leads
  FOR EACH ROW EXECUTE FUNCTION public.enforce_lead_archive_permission();

REVOKE ALL ON FUNCTION public.enforce_lead_creator_attribution()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_activity_creator_attribution()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_lead_archive_permission()
  FROM PUBLIC, anon, authenticated;
