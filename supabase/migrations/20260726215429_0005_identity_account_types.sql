/*
# Phase 0 — Identity System: Account Types, Approval & Profile Extensions

## Purpose
Extend the existing `profiles` table to support the marketplace's four account
types (Customer, Merchant, Factory, Dropshipper) with a factory approval workflow,
per-user language preference (RTL/LTR), and company/business fields — all without
touching the existing RBAC `role` column or any prior schema.

## Modified Tables

### `profiles` (additive columns only — no existing column changed or dropped)
- `account_type` (text, default 'customer') — 'customer' | 'merchant' | 'factory' | 'dropshipper' | 'admin'.
  Orthogonal to `role`: `role` is the RBAC level (super_admin/admin/user) that gates
  platform admin access; `account_type` is the marketplace participant type that
  decides which portal the user sees after login.
- `approval_status` (text, default 'approved') — 'approved' | 'pending' | 'rejected'.
  Factories start 'pending' and cannot access their dashboard until a Super Admin
  approves them. Customers, merchants, and dropshippers are auto-approved on signup.
- `preferred_language` (text, default 'en') — 'en' | 'ar'. Drives RTL/LTR rendering.
- `company_name` (text, nullable) — for merchant/factory.
- `company_type` (text, nullable) — for factory (e.g. 'manufacturer', 'wholesaler').
- `business_license` (text, nullable) — commercial registration number.
- `tax_id` (text, nullable) — tax registration number.
- `address` (text, nullable) — street address.
- `city_id` (uuid, nullable, FK -> cities ON DELETE SET NULL)
- `governorate_id` (uuid, nullable, FK -> governorates ON DELETE SET NULL)
- `country_id` (uuid, nullable, FK -> countries ON DELETE SET NULL)
- `website` (text, nullable)
- `rejection_reason` (text, nullable) — set by admin when rejecting a factory.
- `approved_by` (uuid, nullable, FK -> profiles ON DELETE SET NULL) — admin who approved.
- `approved_at` (timestamptz, nullable) — when approval happened.

## Modified Functions
- `public.handle_new_user()` — updated to read `account_type`, `preferred_language`,
  and company fields from `raw_user_meta_data` (passed by the frontend signUp call),
  and to set `approval_status = 'pending'` for factories, 'approved' otherwise.

## Security (RLS)
- The existing `profiles_update` policy is replaced to additionally prevent a
  non-super-admin from changing `account_type` or `approval_status` (self-escalation
  guard). Super admins can still update any field on any profile (including
  approval_status for the factory approval workflow).
- SELECT / INSERT / DELETE policies unchanged.
- A new helper `public.is_admin_role()` returns true for super_admin OR admin,
  used by future admin-scoped features.

## Email Confirmation
- Attempts to enable email confirmation at the project level via `auth.config`.
  If the table/column is inaccessible, the block is a no-op — the frontend handles
  both confirmed and unconfirmed states gracefully regardless.

## Important Notes
1. The existing `role` column and its CHECK constraint are untouched. `account_type`
   is a separate axis — a super_admin has role='super_admin' and account_type='admin'.
2. The factory approval flow: signup sets approval_status='pending' → the user sees
   a "pending approval" screen after login → a super_admin approves via the new
   Admin Approvals page → the factory user gains dashboard access.
3. `preferred_language` is the user's choice; the frontend sets `document.dir` and
   `document.lang` from it. The value is also seeded from signup metadata.
4. No existing data is lost — all changes are additive ALTER TABLE ADD COLUMN.
*/
-- ---------- extend profiles (additive) ----------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS account_type text NOT NULL DEFAULT 'customer'
    CHECK (account_type IN ('customer','merchant','factory','dropshipper','admin')),
  ADD COLUMN IF NOT EXISTS approval_status text NOT NULL DEFAULT 'approved'
    CHECK (approval_status IN ('approved','pending','rejected')),
  ADD COLUMN IF NOT EXISTS preferred_language text NOT NULL DEFAULT 'en'
    CHECK (preferred_language IN ('en','ar')),
  ADD COLUMN IF NOT EXISTS company_name text,
  ADD COLUMN IF NOT EXISTS company_type text,
  ADD COLUMN IF NOT EXISTS business_license text,
  ADD COLUMN IF NOT EXISTS tax_id text,
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS city_id uuid REFERENCES public.cities(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS governorate_id uuid REFERENCES public.governorates(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS country_id uuid REFERENCES public.countries(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS website text,
  ADD COLUMN IF NOT EXISTS rejection_reason text,
  ADD COLUMN IF NOT EXISTS approved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz;

-- Backfill: any existing profiles get account_type 'admin' if they are super_admin/admin
UPDATE public.profiles
  SET account_type = 'admin'
  WHERE role IN ('super_admin','admin') AND account_type = 'customer';

-- ---------- helper: is the caller an admin-level role? ----------
CREATE OR REPLACE FUNCTION public.is_admin_role()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role IN ('super_admin','admin')
  );
$$;

-- ---------- updated trigger: read account_type + company fields from metadata ----------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_account_type text;
BEGIN
  v_account_type := COALESCE(NEW.raw_user_meta_data->>'account_type', 'customer');

  INSERT INTO public.profiles (
    id, email, full_name, phone,
    account_type, preferred_language, approval_status,
    company_name, company_type, business_license, tax_id,
    address, city_id, governorate_id, country_id, website
  )
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.raw_user_meta_data->>'phone',
    v_account_type,
    COALESCE(NEW.raw_user_meta_data->>'preferred_language', 'en'),
    CASE WHEN v_account_type = 'factory' THEN 'pending' ELSE 'approved' END,
    NULLIF(NEW.raw_user_meta_data->>'company_name', ''),
    NULLIF(NEW.raw_user_meta_data->>'company_type', ''),
    NULLIF(NEW.raw_user_meta_data->>'business_license', ''),
    NULLIF(NEW.raw_user_meta_data->>'tax_id', ''),
    NULLIF(NEW.raw_user_meta_data->>'address', ''),
    NULLIF(NEW.raw_user_meta_data->>'city_id', '')::uuid,
    NULLIF(NEW.raw_user_meta_data->>'governorate_id', '')::uuid,
    NULLIF(NEW.raw_user_meta_data->>'country_id', '')::uuid,
    NULLIF(NEW.raw_user_meta_data->>'website', '')
  );
  RETURN NEW;
END;
$$;

-- ---------- update RLS: prevent self-escalation of account_type / approval_status ----------
DROP POLICY IF EXISTS "profiles_update" ON public.profiles;
CREATE POLICY "profiles_update"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (public.is_super_admin() OR auth.uid() = id)
  WITH CHECK (
    public.is_super_admin()
    OR (
      auth.uid() = id
      AND role = (SELECT role FROM public.profiles WHERE id = auth.uid())
      AND account_type = (SELECT account_type FROM public.profiles WHERE id = auth.uid())
      AND approval_status = (SELECT approval_status FROM public.profiles WHERE id = auth.uid())
    )
  );

-- ---------- indexes for approval workflow ----------
CREATE INDEX IF NOT EXISTS idx_profiles_account_type ON public.profiles(account_type);
CREATE INDEX IF NOT EXISTS idx_profiles_approval_status ON public.profiles(approval_status);

-- ---------- enable email confirmation (best-effort) ----------
DO $$
BEGIN
  UPDATE auth.config SET confirm_email = true;
  RAISE NOTICE 'Email confirmation enabled.';
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'auth.config not directly writable (%). Email confirmation must be enabled via dashboard.', SQLERRM;
END
$$;
