/*
# Marketing Schema Part 3 — Seeds: Feature flags, loyalty rewards, email templates, social accounts
*/

INSERT INTO feature_flags (key, label, description, is_enabled, rollout_percentage, target_roles) VALUES
  ('marketing_campaigns', 'Marketing Campaigns', 'Enable campaign management and tracking', true, 100, '{}'),
  ('marketing_email', 'Email Marketing', 'Enable email templates and delivery tracking', true, 100, '{}'),
  ('marketing_sms', 'SMS Marketing', 'Enable SMS templates and delivery tracking', true, 100, '{}'),
  ('marketing_push', 'Push Notifications', 'Enable push notification campaigns', true, 100, '{}'),
  ('marketing_segments', 'Audience Segmentation', 'Enable dynamic and static segments', true, 100, '{}'),
  ('marketing_coupons', 'Coupons & Promotions', 'Enable coupon management', true, 100, '{}'),
  ('marketing_loyalty', 'Loyalty Program', 'Enable points, levels, and rewards', true, 100, '{}'),
  ('marketing_referrals', 'Referral System', 'Enable referral links and tracking', true, 100, '{}'),
  ('marketing_automation', 'Automation Workflows', 'Enable visual workflow engine', true, 100, '{}'),
  ('marketing_social', 'Social Integrations', 'Enable social media account connections', true, 100, '{}'),
  ('marketing_analytics', 'Marketing Analytics', 'Enable campaign analytics and ROI', true, 100, '{}'),
  ('marketing_ai', 'AI Marketing', 'Enable AI campaign and content generation', true, 100, '{}')
ON CONFLICT DO NOTHING;

INSERT INTO marketing_loyalty_rewards (name, name_ar, description, points_required, reward_type, reward_value) VALUES
  ('50 EGP Discount', 'خصم 50 جنيه', '50 EGP off your next order', 500, 'discount', 50),
  ('100 EGP Discount', 'خصم 100 جنيه', '100 EGP off your next order', 1000, 'discount', 100),
  ('Free Shipping', 'شحن مجاني', 'Free shipping on your next order', 300, 'free_shipping', 0),
  ('250 EGP Discount', 'خصم 250 جنيه', '250 EGP off your next order', 2500, 'discount', 250),
  ('500 EGP Cashback', 'استرداد 500 جنيه', '500 EGP cashback to wallet', 5000, 'cashback', 500),
  ('Free Product Voucher', 'قسيمة منتج مجاني', 'Get a free product up to 300 EGP', 3000, 'free_product', 300)
ON CONFLICT DO NOTHING;

INSERT INTO marketing_email_templates (name, name_ar, subject, body_html, body_text, variables, category) VALUES
  ('Welcome Email', 'بريد الترحيب', 'Welcome to Easy Shopping EG!', '<h1>Welcome!</h1><p>Thank you for joining Easy Shopping EG.</p>', 'Welcome to Easy Shopping EG! Thank you for joining.', '{"first_name"}'::text[], 'welcome'),
  ('Abandoned Cart Reminder', 'تذكير سلة التسوق المتروكة', 'You left items in your cart', '<h1>Don''t forget!</h1><p>You have items waiting in your cart.</p>', 'Don''t forget! You have items waiting in your cart.', '{"first_name","cart_items"}'::text[], 'abandoned_cart'),
  ('Order Confirmation', 'تأكيد الطلب', 'Your order has been confirmed', '<h1>Order Confirmed</h1><p>Thank you for your order #{{order_number}}.</p>', 'Your order has been confirmed. Order #: {{order_number}}', '{"first_name","order_number","total"}'::text[], 'transactional'),
  ('Loyalty Points Earned', 'نقاط الولاء المكتسبة', 'You earned {{points}} loyalty points!', '<h1>Points Earned!</h1><p>You just earned {{points}} loyalty points.</p>', 'You earned {{points}} loyalty points!', '{"first_name","points","total_points"}'::text[], 'loyalty'),
  ('Referral Invitation', 'دعوة الإحالة', 'Invite friends and earn rewards', '<h1>Share the love</h1><p>Invite your friends and both get rewarded!</p>', 'Invite your friends and both get rewarded!', '{"first_name","referral_code","referral_link"}'::text[], 'referral'),
  ('Reorder Reminder', 'تذكير إعادة الطلب', 'Time to reorder?', '<h1>Time to reorder?</h1><p>Your favorite products are waiting.</p>', 'Time to reorder? Your favorite products are waiting.', '{"first_name","product_name"}'::text[], 'reorder')
ON CONFLICT DO NOTHING;

INSERT INTO marketing_sms_templates (name, name_ar, body, variables, category) VALUES
  ('Order Shipped', 'تم شحن الطلب', 'Your order #{{order_number}} has been shipped. Track: {{tracking_link}}', '{"order_number","tracking_link"}'::text[], 'transactional'),
  ('OTP Code', 'رمز التحقق', 'Your verification code is: {{code}}. Valid for 10 minutes.', '{"code"}'::text[], 'otp'),
  ('Flash Sale', 'تخفيضات سريعة', 'Flash Sale! {{discount}}% off everything. Use code {{coupon_code}}. Hurry, ends {{end_time}}!', '{"discount","coupon_code","end_time"}'::text[], 'promotional'),
  ('Loyalty Update', 'تحديث نقاط الولاء', 'You earned {{points}} points! Total: {{total_points}}. Redeem rewards in the app.', '{"points","total_points"}'::text[], 'loyalty')
ON CONFLICT DO NOTHING;
