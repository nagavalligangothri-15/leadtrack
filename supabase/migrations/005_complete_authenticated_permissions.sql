-- Minimum table privileges used by the LeadTrack client.
-- Row visibility and write authorization remain enforced by existing RLS policies.

GRANT USAGE ON SCHEMA public TO authenticated;

GRANT SELECT ON TABLE public.profiles TO authenticated;

GRANT SELECT, INSERT, UPDATE ON TABLE public.dos TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.agents TO authenticated;

GRANT SELECT, INSERT, UPDATE ON TABLE public.products TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.lead_sources TO authenticated;
GRANT SELECT, UPDATE ON TABLE public.lead_stages TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.system_settings TO authenticated;

-- Lead creation is restricted to the SECURITY DEFINER create_lead RPC.
-- Deletion is disabled; authorized users archive leads instead.
GRANT SELECT, UPDATE ON TABLE public.leads TO authenticated;

-- Stage history is read directly and written atomically by database triggers.
GRANT SELECT ON TABLE public.stage_history TO authenticated;

GRANT SELECT, INSERT ON TABLE public.visits TO authenticated;
GRANT SELECT, INSERT ON TABLE public.lead_notes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.targets TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.meetings TO authenticated;

-- lead_code_seq is used only inside create_lead; clients need no sequence privilege.
