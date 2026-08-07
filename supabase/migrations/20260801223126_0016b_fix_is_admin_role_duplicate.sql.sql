/*
# Fix is_admin_role — drop all versions and recreate with search_path
*/

-- Drop ALL versions of is_admin_role
DROP FUNCTION IF EXISTS public.is_admin_role() CASCADE;
DROP FUNCTION IF EXISTS public.is_admin_role(text) CASCADE;

-- Recreate the single correct version
CREATE OR REPLACE FUNCTION public.is_admin_role(p_role text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  RETURN p_role IN ('admin','super_admin');
END;
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin_role(text) FROM anon;
GRANT EXECUTE ON FUNCTION public.is_admin_role(text) TO authenticated;
