/*
# Marketing Schema Part 2 — Segments, Coupons, Loyalty, Referrals, Automation Workflows, Social Integrations
*/

-- ===== marketing_segments =====
CREATE TABLE IF NOT EXISTS marketing_segments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  name_ar text,
  type text NOT NULL DEFAULT 'dynamic' CHECK (type IN ('dynamic','static')),
  target_audience text NOT NULL DEFAULT 'customer' CHECK (target_audience IN ('customer','merchant','factory','dropshipper','all')),
  rules jsonb NOT NULL DEFAULT '[]'::jsonb,
  member_count int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE marketing_segments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_marketing_segments" ON marketing_segments;
CREATE POLICY "select_marketing_segments" ON marketing_segments FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_marketing_segments" ON marketing_segments;
CREATE POLICY "insert_marketing_segments" ON marketing_segments FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_marketing_segments" ON marketing_segments;
CREATE POLICY "update_marketing_segments" ON marketing_segments FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_marketing_segments" ON marketing_segments;
CREATE POLICY "delete_marketing_segments" ON marketing_segments FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_marketing_segments_type ON marketing_segments (type);
CREATE INDEX IF NOT EXISTS idx_marketing_segments_audience ON marketing_segments (target_audience);

-- ===== marketing_coupons =====
CREATE TABLE IF NOT EXISTS marketing_coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  name_ar text,
  type text NOT NULL DEFAULT 'campaign' CHECK (type IN ('campaign','automatic','referral','loyalty')),
  discount_type text NOT NULL DEFAULT 'percentage' CHECK (discount_type IN ('percentage','fixed','free_shipping')),
  discount_value numeric(14,2) NOT NULL DEFAULT 0,
  min_order_value numeric(14,2) NOT NULL DEFAULT 0,
  max_discount numeric(14,2) NOT NULL DEFAULT 0,
  usage_limit int NOT NULL DEFAULT 0,
  usage_count int NOT NULL DEFAULT 0,
  per_user_limit int NOT NULL DEFAULT 1,
  campaign_id uuid REFERENCES marketing_campaigns(id) ON DELETE SET NULL,
  starts_at timestamptz,
  expires_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE marketing_coupons ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_marketing_coupons" ON marketing_coupons;
CREATE POLICY "select_marketing_coupons" ON marketing_coupons FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_marketing_coupons" ON marketing_coupons;
CREATE POLICY "insert_marketing_coupons" ON marketing_coupons FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_marketing_coupons" ON marketing_coupons;
CREATE POLICY "update_marketing_coupons" ON marketing_coupons FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_marketing_coupons" ON marketing_coupons;
CREATE POLICY "delete_marketing_coupons" ON marketing_coupons FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_marketing_coupons_code ON marketing_coupons (code);
CREATE INDEX IF NOT EXISTS idx_marketing_coupons_type ON marketing_coupons (type);
CREATE INDEX IF NOT EXISTS idx_marketing_coupons_active ON marketing_coupons (is_active);
CREATE INDEX IF NOT EXISTS idx_marketing_coupons_expires ON marketing_coupons (expires_at);

-- ===== marketing_loyalty_programs =====
CREATE TABLE IF NOT EXISTS marketing_loyalty_programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  points int NOT NULL DEFAULT 0,
  level text NOT NULL DEFAULT 'bronze' CHECK (level IN ('bronze','silver','gold','platinum','diamond')),
  total_earned int NOT NULL DEFAULT 0,
  total_redeemed int NOT NULL DEFAULT 0,
  tier_threshold int NOT NULL DEFAULT 0,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE marketing_loyalty_programs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_marketing_loyalty" ON marketing_loyalty_programs;
CREATE POLICY "select_marketing_loyalty" ON marketing_loyalty_programs FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_marketing_loyalty" ON marketing_loyalty_programs;
CREATE POLICY "insert_marketing_loyalty" ON marketing_loyalty_programs FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_marketing_loyalty" ON marketing_loyalty_programs;
CREATE POLICY "update_marketing_loyalty" ON marketing_loyalty_programs FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_marketing_loyalty" ON marketing_loyalty_programs;
CREATE POLICY "delete_marketing_loyalty" ON marketing_loyalty_programs FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_marketing_loyalty_user ON marketing_loyalty_programs (user_id);
CREATE INDEX IF NOT EXISTS idx_marketing_loyalty_level ON marketing_loyalty_programs (level);

-- ===== marketing_loyalty_rewards =====
CREATE TABLE IF NOT EXISTS marketing_loyalty_rewards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  name_ar text,
  description text,
  points_required int NOT NULL DEFAULT 0,
  reward_type text NOT NULL DEFAULT 'discount' CHECK (reward_type IN ('discount','free_product','free_shipping','cashback','voucher')),
  reward_value numeric(14,2) NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE marketing_loyalty_rewards ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_marketing_loyalty_rewards" ON marketing_loyalty_rewards;
CREATE POLICY "select_marketing_loyalty_rewards" ON marketing_loyalty_rewards FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_marketing_loyalty_rewards" ON marketing_loyalty_rewards;
CREATE POLICY "insert_marketing_loyalty_rewards" ON marketing_loyalty_rewards FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_marketing_loyalty_rewards" ON marketing_loyalty_rewards;
CREATE POLICY "update_marketing_loyalty_rewards" ON marketing_loyalty_rewards FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_marketing_loyalty_rewards" ON marketing_loyalty_rewards;
CREATE POLICY "delete_marketing_loyalty_rewards" ON marketing_loyalty_rewards FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));

-- ===== marketing_loyalty_transactions =====
CREATE TABLE IF NOT EXISTS marketing_loyalty_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id uuid NOT NULL REFERENCES marketing_loyalty_programs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  transaction_type text NOT NULL CHECK (transaction_type IN ('earn','redeem','expire','adjust')),
  points int NOT NULL DEFAULT 0,
  reference_type text,
  reference_id uuid,
  expires_at date,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE marketing_loyalty_transactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_marketing_loyalty_txns" ON marketing_loyalty_transactions;
CREATE POLICY "select_marketing_loyalty_txns" ON marketing_loyalty_transactions FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_marketing_loyalty_txns" ON marketing_loyalty_transactions;
CREATE POLICY "insert_marketing_loyalty_txns" ON marketing_loyalty_transactions FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "delete_marketing_loyalty_txns" ON marketing_loyalty_transactions;
CREATE POLICY "delete_marketing_loyalty_txns" ON marketing_loyalty_transactions FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_marketing_loyalty_txns_program ON marketing_loyalty_transactions (program_id);
CREATE INDEX IF NOT EXISTS idx_marketing_loyalty_txns_user ON marketing_loyalty_transactions (user_id);

-- ===== marketing_referrals =====
CREATE TABLE IF NOT EXISTS marketing_referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid NOT NULL,
  referral_code text NOT NULL UNIQUE,
  referred_id uuid,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','signed_up','converted','rewarded','expired')),
  referrer_reward_type text NOT NULL DEFAULT 'points' CHECK (referrer_reward_type IN ('points','discount','cash')),
  referrer_reward_value numeric(14,2) NOT NULL DEFAULT 0,
  referred_reward_type text NOT NULL DEFAULT 'discount' CHECK (referred_reward_type IN ('points','discount','cash')),
  referred_reward_value numeric(14,2) NOT NULL DEFAULT 0,
  converted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE marketing_referrals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_marketing_referrals" ON marketing_referrals;
CREATE POLICY "select_marketing_referrals" ON marketing_referrals FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_marketing_referrals" ON marketing_referrals;
CREATE POLICY "insert_marketing_referrals" ON marketing_referrals FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_marketing_referrals" ON marketing_referrals;
CREATE POLICY "update_marketing_referrals" ON marketing_referrals FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_marketing_referrals" ON marketing_referrals;
CREATE POLICY "delete_marketing_referrals" ON marketing_referrals FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_marketing_referrals_referrer ON marketing_referrals (referrer_id);
CREATE INDEX IF NOT EXISTS idx_marketing_referrals_status ON marketing_referrals (status);
CREATE INDEX IF NOT EXISTS idx_marketing_referrals_code ON marketing_referrals (referral_code);

-- ===== marketing_automation_workflows =====
CREATE TABLE IF NOT EXISTS marketing_automation_workflows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  name_ar text,
  trigger_type text NOT NULL CHECK (trigger_type IN ('signup','purchase','abandoned_cart','birthday','loyalty_milestone','coupon_expired','low_stock','inactivity','manual','scheduled','referral')),
  trigger_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','paused','archived')),
  steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  enrolled_count int NOT NULL DEFAULT 0,
  completed_count int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE marketing_automation_workflows ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_marketing_workflows" ON marketing_automation_workflows;
CREATE POLICY "select_marketing_workflows" ON marketing_automation_workflows FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_marketing_workflows" ON marketing_automation_workflows;
CREATE POLICY "insert_marketing_workflows" ON marketing_automation_workflows FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_marketing_workflows" ON marketing_automation_workflows;
CREATE POLICY "update_marketing_workflows" ON marketing_automation_workflows FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_marketing_workflows" ON marketing_automation_workflows;
CREATE POLICY "delete_marketing_workflows" ON marketing_automation_workflows FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_marketing_workflows_status ON marketing_automation_workflows (status);
CREATE INDEX IF NOT EXISTS idx_marketing_workflows_trigger ON marketing_automation_workflows (trigger_type);

-- ===== marketing_social_accounts =====
CREATE TABLE IF NOT EXISTS marketing_social_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  platform text NOT NULL CHECK (platform IN ('facebook','instagram','whatsapp','telegram','tiktok','twitter','linkedin','youtube')),
  account_name text NOT NULL,
  handle text,
  is_connected boolean NOT NULL DEFAULT false,
  access_token_encrypted text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE marketing_social_accounts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_marketing_social" ON marketing_social_accounts;
CREATE POLICY "select_marketing_social" ON marketing_social_accounts FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_marketing_social" ON marketing_social_accounts;
CREATE POLICY "insert_marketing_social" ON marketing_social_accounts FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_marketing_social" ON marketing_social_accounts;
CREATE POLICY "update_marketing_social" ON marketing_social_accounts FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_marketing_social" ON marketing_social_accounts;
CREATE POLICY "delete_marketing_social" ON marketing_social_accounts FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_marketing_social_platform ON marketing_social_accounts (platform);
