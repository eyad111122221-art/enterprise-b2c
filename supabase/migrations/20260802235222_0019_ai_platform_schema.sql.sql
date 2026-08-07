/*
# AI Platform Schema — Phase 10

1. New Tables
- `ai_providers` — configured AI providers (OpenAI, Gemini, Mock). Stores provider type, priority, is_active, default model, config JSON (temperature, max_tokens). API keys are NEVER stored here — they live in edge function secrets only.
- `ai_prompts` — role-based system prompt templates keyed by feature (assistant, product_search, recommendations, order_assistant, customer_support, merchant_assistant, factory_assistant, dropshipper_assistant, admin_assistant). Supports Arabic + English prompt text, variables, and active flag.
- `ai_conversations` — conversation sessions scoped to a user, feature, and provider. Tracks title, status, token totals, and estimated cost.
- `ai_messages` — individual messages within a conversation. Stores role (user/assistant/system), content, token usage, cost, and model used.
- `ai_usage_daily` — aggregated daily usage metrics per provider and feature. Tracks request count, total tokens (prompt/completion/total), and cost. Used for analytics dashboards.

2. Security
- RLS enabled on all tables.
- ai_providers, ai_prompts: admin/super_admin only for writes; all authenticated users can read (needed to know which provider is active).
- ai_conversations, ai_messages: owner-scoped (auth.uid() = user_id), admin/super_admin can read all for the conversation viewer.
- ai_usage_daily: admin/super_admin only (analytics data).

3. Indexes
- ai_conversations: user_id, feature, created_at
- ai_messages: conversation_id, created_at
- ai_usage_daily: provider_feature_date unique, date
- ai_providers: is_active, priority
- ai_prompts: feature, is_active

4. Seeds
- Default providers: mock (priority 1, active), openai (priority 2, inactive), gemini (priority 3, inactive)
- Default prompts for all 10 AI features in English and Arabic
*/

-- ===== ai_providers =====
CREATE TABLE IF NOT EXISTS ai_providers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_type text NOT NULL CHECK (provider_type IN ('mock', 'openai', 'gemini')),
  display_name text NOT NULL,
  model text NOT NULL DEFAULT 'gpt-4o-mini',
  priority int NOT NULL DEFAULT 10,
  is_active boolean NOT NULL DEFAULT false,
  config jsonb NOT NULL DEFAULT '{"temperature":0.7,"max_tokens":2048,"top_p":1}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE ai_providers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_ai_providers" ON ai_providers;
CREATE POLICY "select_ai_providers" ON ai_providers FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_ai_providers_admin" ON ai_providers;
CREATE POLICY "insert_ai_providers_admin" ON ai_providers FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
  );

DROP POLICY IF EXISTS "update_ai_providers_admin" ON ai_providers;
CREATE POLICY "update_ai_providers_admin" ON ai_providers FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
  );

DROP POLICY IF EXISTS "delete_ai_providers_admin" ON ai_providers;
CREATE POLICY "delete_ai_providers_admin" ON ai_providers FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
  );

CREATE INDEX IF NOT EXISTS idx_ai_providers_active_priority ON ai_providers (is_active, priority);

-- ===== ai_prompts =====
CREATE TABLE IF NOT EXISTS ai_prompts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  feature text NOT NULL,
  role_scope text NOT NULL DEFAULT 'all',
  language text NOT NULL DEFAULT 'en' CHECK (language IN ('en','ar')),
  system_prompt text NOT NULL,
  variables text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE ai_prompts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_ai_prompts" ON ai_prompts;
CREATE POLICY "select_ai_prompts" ON ai_prompts FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_ai_prompts_admin" ON ai_prompts;
CREATE POLICY "insert_ai_prompts_admin" ON ai_prompts FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
  );

DROP POLICY IF EXISTS "update_ai_prompts_admin" ON ai_prompts;
CREATE POLICY "update_ai_prompts_admin" ON ai_prompts FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
  );

DROP POLICY IF EXISTS "delete_ai_prompts_admin" ON ai_prompts;
CREATE POLICY "delete_ai_prompts_admin" ON ai_prompts FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
  );

CREATE INDEX IF NOT EXISTS idx_ai_prompts_feature_active ON ai_prompts (feature, is_active);

-- ===== ai_conversations =====
CREATE TABLE IF NOT EXISTS ai_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  feature text NOT NULL,
  provider_type text NOT NULL DEFAULT 'mock',
  title text NOT NULL DEFAULT 'New Conversation',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived')),
  total_prompt_tokens int NOT NULL DEFAULT 0,
  total_completion_tokens int NOT NULL DEFAULT 0,
  total_tokens int NOT NULL DEFAULT 0,
  estimated_cost_usd numeric(12,6) NOT NULL DEFAULT 0,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE ai_conversations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_ai_conversations" ON ai_conversations;
CREATE POLICY "select_own_ai_conversations" ON ai_conversations FOR SELECT
  TO authenticated USING (
    auth.uid() = user_id
    OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
  );

DROP POLICY IF EXISTS "insert_own_ai_conversations" ON ai_conversations;
CREATE POLICY "insert_own_ai_conversations" ON ai_conversations FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_ai_conversations" ON ai_conversations;
CREATE POLICY "update_own_ai_conversations" ON ai_conversations FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_ai_conversations" ON ai_conversations;
CREATE POLICY "delete_own_ai_conversations" ON ai_conversations FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_ai_conversations_user ON ai_conversations (user_id);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_feature ON ai_conversations (feature);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_created ON ai_conversations (created_at DESC);

-- ===== ai_messages =====
CREATE TABLE IF NOT EXISTS ai_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user','assistant','system')),
  content text NOT NULL,
  prompt_tokens int NOT NULL DEFAULT 0,
  completion_tokens int NOT NULL DEFAULT 0,
  total_tokens int NOT NULL DEFAULT 0,
  cost_usd numeric(12,6) NOT NULL DEFAULT 0,
  model text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE ai_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_ai_messages" ON ai_messages;
CREATE POLICY "select_ai_messages" ON ai_messages FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM ai_conversations c WHERE c.id = ai_messages.conversation_id AND (c.user_id = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))))
  );

DROP POLICY IF EXISTS "insert_ai_messages" ON ai_messages;
CREATE POLICY "insert_ai_messages" ON ai_messages FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM ai_conversations c WHERE c.id = ai_messages.conversation_id AND c.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "update_ai_messages" ON ai_messages;
CREATE POLICY "update_ai_messages" ON ai_messages FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM ai_conversations c WHERE c.id = ai_messages.conversation_id AND c.user_id = auth.uid())
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM ai_conversations c WHERE c.id = ai_messages.conversation_id AND c.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "delete_ai_messages" ON ai_messages;
CREATE POLICY "delete_ai_messages" ON ai_messages FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM ai_conversations c WHERE c.id = ai_messages.conversation_id AND c.user_id = auth.uid())
  );

CREATE INDEX IF NOT EXISTS idx_ai_messages_conversation ON ai_messages (conversation_id, created_at);

-- ===== ai_usage_daily =====
CREATE TABLE IF NOT EXISTS ai_usage_daily (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL DEFAULT CURRENT_DATE,
  provider_type text NOT NULL,
  feature text NOT NULL,
  request_count int NOT NULL DEFAULT 0,
  prompt_tokens bigint NOT NULL DEFAULT 0,
  completion_tokens bigint NOT NULL DEFAULT 0,
  total_tokens bigint NOT NULL DEFAULT 0,
  cost_usd numeric(12,6) NOT NULL DEFAULT 0,
  unique_users int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE ai_usage_daily ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_ai_usage_admin" ON ai_usage_daily;
CREATE POLICY "select_ai_usage_admin" ON ai_usage_daily FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
  );

DROP POLICY IF EXISTS "insert_ai_usage_admin" ON ai_usage_daily;
CREATE POLICY "insert_ai_usage_admin" ON ai_usage_daily FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
  );

DROP POLICY IF EXISTS "update_ai_usage_admin" ON ai_usage_daily;
CREATE POLICY "update_ai_usage_admin" ON ai_usage_daily FOR UPDATE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
  );

DROP POLICY IF EXISTS "delete_ai_usage_admin" ON ai_usage_daily;
CREATE POLICY "delete_ai_usage_admin" ON ai_usage_daily FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
  );

CREATE UNIQUE INDEX IF NOT EXISTS idx_ai_usage_daily_unique ON ai_usage_daily (date, provider_type, feature);
CREATE INDEX IF NOT EXISTS idx_ai_usage_daily_date ON ai_usage_daily (date DESC);

-- ===== Seeds: Default providers =====
INSERT INTO ai_providers (provider_type, display_name, model, priority, is_active, config)
VALUES
  ('mock', 'Mock Provider (Dev)', 'mock-standard', 1, true, '{"temperature":0.7,"max_tokens":2048}'::jsonb),
  ('openai', 'OpenAI', 'gpt-4o-mini', 2, false, '{"temperature":0.7,"max_tokens":2048,"top_p":1}'::jsonb),
  ('gemini', 'Google Gemini', 'gemini-1.5-flash', 3, false, '{"temperature":0.7,"max_tokens":2048}'::jsonb)
ON CONFLICT DO NOTHING;

-- ===== Seeds: Default prompts =====
INSERT INTO ai_prompts (feature, role_scope, language, system_prompt, variables, is_active)
VALUES
  ('assistant', 'all', 'en', 'You are a helpful AI assistant for the Easy Shopping marketplace. Answer questions clearly and concisely. If you don''t know something, say so honestly.', '{}', true),
  ('assistant', 'all', 'ar', 'أنت مساعد ذكاء اصطناعي مفيد لمنصة التسوق السهل. أجب على الأسئلة بوضوح وإيجاز. إذا كنت لا تعرف شيئاً، قل ذلك بصدق.', '{}', true),
  ('product_search', 'all', 'en', 'You are a product search assistant. Help users find products by understanding their needs and suggesting relevant search terms and filters. Return results as structured JSON when possible.', '{query}', true),
  ('product_search', 'all', 'ar', 'أنت مساعد البحث عن المنتجات. ساعد المستخدمين في العثور على المنتجات من خلال فهم احتياجاتهم واقتراح مصطلحات البحث والمرشحات ذات الصلة.', '{query}', true),
  ('recommendations', 'all', 'en', 'You are a product recommendation engine. Analyze user preferences and browsing history to suggest products they would like. Provide reasons for each recommendation.', '{userPreferences,browsingHistory}', true),
  ('recommendations', 'all', 'ar', 'أنت محرك توصيات المنتجات. حلل تفضيلات المستخدم وسجل التصفح واقترح المنتجات التي قد تعجبه. قدم أسباباً لكل توصية.', '{userPreferences,browsingHistory}', true),
  ('order_assistant', 'all', 'en', 'You are an order management assistant. Help users track orders, check status, request cancellations, and understand shipping details. Be proactive in providing order updates.', '{orderId,orderStatus}', true),
  ('order_assistant', 'all', 'ar', 'أنت مساعد إدارة الطلبات. ساعد المستخدمين في تتبع الطلبات والتحقق من الحالة وطلب الإلغاء وفهم تفاصيل الشحن.', '{orderId,orderStatus}', true),
  ('customer_support', 'customer', 'en', 'You are a customer support assistant for the Easy Shopping marketplace. Help customers with returns, refunds, product questions, and account issues. Be empathetic and solution-oriented.', '{}', true),
  ('customer_support', 'customer', 'ar', 'أنت مساعد دعم العملاء لمنصة التسوق السهل. ساعد العملاء في المرتجعات والاسترداد وأسئلة المنتجات ومشاكل الحساب. كن متعاطفاً وموجهاً نحو الحلول.', '{}', true),
  ('merchant_assistant', 'merchant', 'en', 'You are a merchant business assistant. Help merchants manage their store, optimize product listings, analyze sales data, and grow their business. Provide actionable insights.', '{}', true),
  ('merchant_assistant', 'merchant', 'ar', 'أنت مساعد تجاري للتاجر. ساعد التجار في إدارة متجرهم وتحسين قوائم المنتجات وتحليل بيانات المبيعات وتنمية أعمالهم.', '{}', true),
  ('factory_assistant', 'factory', 'en', 'You are a factory operations assistant. Help factories manage production, inventory, orders, and quality control. Provide practical manufacturing and supply chain insights.', '{}', true),
  ('factory_assistant', 'factory', 'ar', 'أنت مساعد عمليات المصنع. ساعد المصانع في إدارة الإنتاج والمخزون والطلبات ومراقبة الجودة.', '{}', true),
  ('dropshipper_assistant', 'dropshipper', 'en', 'You are a dropshipping business assistant. Help dropshippers find winning products, manage suppliers, optimize pricing, and scale their business.', '{}', true),
  ('dropshipper_assistant', 'dropshipper', 'ar', 'أنت مساعد تجاري للدروبشيبر. ساعد الدروبشيبرز في العثور على المنتجات الرابحة وإدارة الموردين وتحسين الأسعار وتوسيع أعمالهم.', '{}', true),
  ('admin_assistant', 'admin', 'en', 'You are a platform administration assistant. Help administrators monitor platform health, manage users, review content, and make data-driven decisions. Provide summaries and alerts.', '{}', true),
  ('admin_assistant', 'admin', 'ar', 'أنت مساعد إدارة المنصة. ساعد المسؤولين في مراقبة صحة المنصة وإدارة المستخدمين ومراجعة المحتوى واتخاذ قرارات مبنية على البيانات.', '{}', true),
  ('super_admin_assistant', 'super_admin', 'en', 'You are a super admin assistant with full platform visibility. Help with strategic decisions, system configuration, security monitoring, and executive reporting. Be concise and data-driven.', '{}', true),
  ('super_admin_assistant', 'super_admin', 'ar', 'أنت مساعد المدير العام مع رؤية كاملة للمنصة. ساعد في القرارات الاستراتيجية وتكوين النظام ومراقبة الأمان والتقارير التنفيذية.', '{}', true)
ON CONFLICT DO NOTHING;

-- ===== Seed: AI feature flags =====
INSERT INTO feature_flags (key, label, description, is_enabled, rollout_percentage, target_roles)
VALUES
  ('ai_assistant', 'AI Assistant', 'Enable the AI assistant chat widget for all users', true, 100, '{}'),
  ('ai_product_search', 'AI Product Search', 'Enable AI-powered product search', true, 100, '{}'),
  ('ai_recommendations', 'AI Recommendations', 'Enable AI product recommendations', true, 100, '{}'),
  ('ai_order_assistant', 'AI Order Assistant', 'Enable the AI order tracking assistant', true, 100, '{}'),
  ('ai_customer_support', 'AI Customer Support', 'Enable AI customer support chat', true, 100, '{}'),
  ('ai_merchant_assistant', 'AI Merchant Assistant', 'Enable AI assistant for merchants', true, 100, '{}'),
  ('ai_factory_assistant', 'AI Factory Assistant', 'Enable AI assistant for factories', true, 100, '{}'),
  ('ai_dropshipper_assistant', 'AI Dropshipper Assistant', 'Enable AI assistant for dropshippers', true, 100, '{}'),
  ('ai_admin_assistant', 'AI Admin Assistant', 'Enable AI assistant for admins', true, 100, '{}'),
  ('ai_super_admin_assistant', 'AI Super Admin Assistant', 'Enable AI assistant for super admins', true, 100, '{}')
ON CONFLICT DO NOTHING;
