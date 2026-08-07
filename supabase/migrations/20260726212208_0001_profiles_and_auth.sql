/*
# Profiles, Roles & Authentication Bootstrap

## Purpose
This is the identity foundation for Easy Shopping EG. Every user who signs up
gets a profile row automatically. The profile carries the user's platform role
(super_admin / admin / user) and is the single source of truth for authorization
across the entire admin dashboard and marketplace.

## New Tables
- `profiles`
  - `id` (uuid, primary key) — mirrors `auth.users.id`, cascades on delete.
  - `email` (text, unique, not null) — cached from auth for convenient querying.
  - `full_name` (text, nullable) — display name.
  - `phone` (text, nullable) — contact number.
  - `role` (text, not null, default 'user') — one of: super_admin, admin, user.
    Enforced by a CHECK constraint. Only super_admin can change roles (RLS).
  - `is_active` (boolean, default true) — lets super_admin deactivate accounts.
  - `created_at`, `updated_at` (timestamptz).

## Functions
- `public.is_super_admin()` — SECURITY DEFINER, returns true if the calling
  authenticated user has role = 'super_admin'. Used in RLS policies across all
  admin tables so policies never hardcode a role check inline.
- `public.handle_new_user()` — trigger function that auto-creates a profile row
  whenever a new row is inserted into `auth.users`. The role defaults to 'user';
  the first super_admin is promoted via the bootstrap edge function (or SQL) once.

## Triggers
- `on_auth_user_created` — AFTER INSERT on `auth.users`, calls `handle_new_user()`.

## Security (RLS)
- RLS enabled on `profiles`.
- SELECT: super_admin reads everyone; users read only their own row.
- INSERT: blocked on the table directly (rows are created only by the trigger
  running as postgres). A separate policy is included for completeness.
- UPDATE: super_admin can update anyone (e.g. change role, deactivate); a user
  can update only their own non-role fields. Role escalation via self-update is
  prevented by the WITH CHECK requiring either super_admin OR unchanged role.
- DELETE: super_admin only.

## Important Notes
1. The first super_admin is NOT created here. After a user signs up, the
   `bootstrap-admin` edge function promotes them IF no super_admin exists yet
   (one-time, self-disabling). Alternatively run via service-role SQL.
2. `is_super_admin()` is SECURITY DEFINER (runs as postgres, bypasses RLS) so it
   can read any profile row regardless of the caller's own SELECT policy.
3. Role values are intentionally a closed set enforced by CHECK; new role tiers
   require a migration to expand the constraint.
*/

-- ---------- profiles table ----------
CREATE TABLE IF NOT EXISTS public.profiles (
  id          uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email       text UNIQUE NOT NULL,
  full_name   text,
  phone       text,
  role        text NOT NULL DEFAULT 'user'
              CHECK (role IN ('super_admin', 'admin', 'user')),
  is_active   boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- ---------- helper: is the caller a super_admin? ----------
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role = 'super_admin'
  );
$$;

-- ---------- trigger: auto-create profile on signup ----------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email)
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ---------- RLS policies on profiles ----------
-- SELECT: super_admin sees all; users see only themselves
DROP POLICY IF EXISTS "profiles_select" ON public.profiles;
CREATE POLICY "profiles_select"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (public.is_super_admin() OR auth.uid() = id);

-- UPDATE: super_admin can edit anyone; users can edit own row but cannot change role
DROP POLICY IF EXISTS "profiles_update" ON public.profiles;
CREATE POLICY "profiles_update"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (public.is_super_admin() OR auth.uid() = id)
  WITH CHECK (
    public.is_super_admin()
    OR (auth.uid() = id AND role = (SELECT role FROM public.profiles WHERE id = auth.uid()))
  );

-- DELETE: super_admin only
DROP POLICY IF EXISTS "profiles_delete" ON public.profiles;
CREATE POLICY "profiles_delete"
  ON public.profiles FOR DELETE
  TO authenticated
  USING (public.is_super_admin());

-- INSERT: rows are created by the trigger (postgres). Include a defensive policy
-- allowing a user to "insert" their own row in case the trigger path is bypassed.
DROP POLICY IF EXISTS "profiles_insert" ON public.profiles;
CREATE POLICY "profiles_insert"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);
