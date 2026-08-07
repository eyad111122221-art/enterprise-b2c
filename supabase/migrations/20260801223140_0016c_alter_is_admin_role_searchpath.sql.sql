/*
# Fix is_admin_role search_path — use ALTER FUNCTION
*/
ALTER FUNCTION public.is_admin_role(text) SET search_path = public;
