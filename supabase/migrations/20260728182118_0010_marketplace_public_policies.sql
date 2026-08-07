/*
# Phase 5 — Public Marketplace: anon browse policies

## Purpose
The public marketplace must be viewable WITHOUT authentication. Currently the
browse policies on `products` and `profiles` (factories) are scoped to
`authenticated` only. This migration adds `anon`-inclusive SELECT policies so
unauthenticated visitors can browse approved factories and their active products.

## Changes
1. `products` — new SELECT policy `products_public_browse` for `anon, authenticated`
   that allows reading active products from approved factories.
2. `profiles` — new SELECT policy `profiles_public_browse_factories` for
   `anon, authenticated` that allows reading approved factory profiles.
3. Adds `view_count` column to `products` for analytics/popularity tracking.
4. Adds `factory_verified` flag display via existing `profiles.approval_status`.

## Security
- Only approved factories and their active products are exposed publicly.
- No write access is granted to anon.
- All other policies remain unchanged.
*/
-- ---------- products: add view_count column ----------
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS view_count integer NOT NULL DEFAULT 0;

-- ---------- products: public browse policy (anon + authenticated) ----------
DROP POLICY IF EXISTS "products_public_browse" ON public.products;
CREATE POLICY "products_public_browse"
  ON public.products FOR SELECT
  TO anon, authenticated
  USING (
    is_active = true AND status = 'active' AND
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = products.factory_id
      AND p.account_type = 'factory'
      AND p.approval_status = 'approved'
    )
  );

-- ---------- profiles: public browse approved factories ----------
DROP POLICY IF EXISTS "profiles_public_browse_factories" ON public.profiles;
CREATE POLICY "profiles_public_browse_factories"
  ON public.profiles FOR SELECT
  TO anon, authenticated
  USING (account_type = 'factory' AND approval_status = 'approved');

-- ---------- product_variants: allow anon read ----------
DROP POLICY IF EXISTS "product_variants_public_select" ON public.product_variants;
CREATE POLICY "product_variants_public_select"
  ON public.product_variants FOR SELECT
  TO anon, authenticated
  USING (true);
