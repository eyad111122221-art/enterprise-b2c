/*
# Phase 9.5 — Fix log_audit function signature change

The log_audit function needs to be dropped and recreated because
CREATE OR REPLACE cannot change the return type when the signature
has default parameters that changed. We drop and recreate it with
the same signature but with SET search_path = public.
*/

DROP FUNCTION IF EXISTS public.log_audit(text, text, uuid, jsonb) CASCADE;

CREATE OR REPLACE FUNCTION public.log_audit(
  p_action text,
  p_entity_type text DEFAULT NULL,
  p_entity_id uuid DEFAULT NULL,
  p_details jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.audit_logs (action, entity_type, entity_id, details, actor_id)
  VALUES (p_action, p_entity_type, p_entity_id, p_details, auth.uid());
END;
$$;

REVOKE EXECUTE ON FUNCTION public.log_audit(text, text, uuid, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.log_audit(text, text, uuid, jsonb) TO authenticated;
