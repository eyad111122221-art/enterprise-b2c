import { supabase } from "@/lib/supabase";
import type {
  MarketingCampaignRow, MarketingEmailTemplateRow, MarketingEmailLogRow,
  MarketingSMSTemplateRow, MarketingSMSLogRow, MarketingPushRow,
  MarketingSegmentRow, MarketingCouponRow, MarketingLoyaltyProgramRow,
  MarketingLoyaltyRewardRow, MarketingLoyaltyTxnRow, MarketingReferralRow,
  MarketingWorkflowRow, MarketingSocialAccountRow,
} from "@/lib/types";

// ---- Campaigns ----

export async function getCampaigns(): Promise<MarketingCampaignRow[]> {
  const { data } = await supabase.from("marketing_campaigns").select("*").order("created_at", { ascending: false }).limit(200);
  return (data as MarketingCampaignRow[]) ?? [];
}

export async function createCampaign(payload: Partial<MarketingCampaignRow>): Promise<MarketingCampaignRow | null> {
  const { data } = await supabase.from("marketing_campaigns").insert(payload).select("*").maybeSingle();
  return (data as MarketingCampaignRow) ?? null;
}

export async function updateCampaign(id: string, payload: Partial<MarketingCampaignRow>): Promise<void> {
  await supabase.from("marketing_campaigns").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

export async function deleteCampaign(id: string): Promise<void> {
  await supabase.from("marketing_campaigns").delete().eq("id", id);
}

// ---- Email Templates ----

export async function getEmailTemplates(): Promise<MarketingEmailTemplateRow[]> {
  const { data } = await supabase.from("marketing_email_templates").select("*").order("created_at", { ascending: false }).limit(100);
  return (data as MarketingEmailTemplateRow[]) ?? [];
}

export async function createEmailTemplate(payload: Partial<MarketingEmailTemplateRow>): Promise<MarketingEmailTemplateRow | null> {
  const { data } = await supabase.from("marketing_email_templates").insert(payload).select("*").maybeSingle();
  return (data as MarketingEmailTemplateRow) ?? null;
}

export async function updateEmailTemplate(id: string, payload: Partial<MarketingEmailTemplateRow>): Promise<void> {
  await supabase.from("marketing_email_templates").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

export async function deleteEmailTemplate(id: string): Promise<void> {
  await supabase.from("marketing_email_templates").delete().eq("id", id);
}

// ---- Email Logs ----

export async function getEmailLogs(campaignId?: string): Promise<MarketingEmailLogRow[]> {
  let q = supabase.from("marketing_email_logs").select("*").order("created_at", { ascending: false }).limit(200);
  if (campaignId) q = q.eq("campaign_id", campaignId);
  const { data } = await q;
  return (data as MarketingEmailLogRow[]) ?? [];
}

// ---- SMS Templates ----

export async function getSMSTemplates(): Promise<MarketingSMSTemplateRow[]> {
  const { data } = await supabase.from("marketing_sms_templates").select("*").order("created_at", { ascending: false }).limit(100);
  return (data as MarketingSMSTemplateRow[]) ?? [];
}

export async function createSMSTemplate(payload: Partial<MarketingSMSTemplateRow>): Promise<MarketingSMSTemplateRow | null> {
  const { data } = await supabase.from("marketing_sms_templates").insert(payload).select("*").maybeSingle();
  return (data as MarketingSMSTemplateRow) ?? null;
}

export async function deleteSMSTemplate(id: string): Promise<void> {
  await supabase.from("marketing_sms_templates").delete().eq("id", id);
}

// ---- SMS Logs ----

export async function getSMSLogs(): Promise<MarketingSMSLogRow[]> {
  const { data } = await supabase.from("marketing_sms_logs").select("*").order("created_at", { ascending: false }).limit(200);
  return (data as MarketingSMSLogRow[]) ?? [];
}

// ---- Push Notifications ----

export async function getPushNotifications(): Promise<MarketingPushRow[]> {
  const { data } = await supabase.from("marketing_push_notifications").select("*").order("created_at", { ascending: false }).limit(100);
  return (data as MarketingPushRow[]) ?? [];
}

export async function createPushNotification(payload: Partial<MarketingPushRow>): Promise<MarketingPushRow | null> {
  const { data } = await supabase.from("marketing_push_notifications").insert(payload).select("*").maybeSingle();
  return (data as MarketingPushRow) ?? null;
}

export async function updatePushNotification(id: string, payload: Partial<MarketingPushRow>): Promise<void> {
  await supabase.from("marketing_push_notifications").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

// ---- Segments ----

export async function getSegments(): Promise<MarketingSegmentRow[]> {
  const { data } = await supabase.from("marketing_segments").select("*").order("created_at", { ascending: false }).limit(100);
  return (data as MarketingSegmentRow[]) ?? [];
}

export async function createSegment(payload: Partial<MarketingSegmentRow>): Promise<MarketingSegmentRow | null> {
  const { data } = await supabase.from("marketing_segments").insert(payload).select("*").maybeSingle();
  return (data as MarketingSegmentRow) ?? null;
}

export async function updateSegment(id: string, payload: Partial<MarketingSegmentRow>): Promise<void> {
  await supabase.from("marketing_segments").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

export async function deleteSegment(id: string): Promise<void> {
  await supabase.from("marketing_segments").delete().eq("id", id);
}

// ---- Coupons ----

export async function getCoupons(): Promise<MarketingCouponRow[]> {
  const { data } = await supabase.from("marketing_coupons").select("*").order("created_at", { ascending: false }).limit(200);
  return (data as MarketingCouponRow[]) ?? [];
}

export async function createCoupon(payload: Partial<MarketingCouponRow>): Promise<MarketingCouponRow | null> {
  const { data } = await supabase.from("marketing_coupons").insert(payload).select("*").maybeSingle();
  return (data as MarketingCouponRow) ?? null;
}

export async function updateCoupon(id: string, payload: Partial<MarketingCouponRow>): Promise<void> {
  await supabase.from("marketing_coupons").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

export async function deleteCoupon(id: string): Promise<void> {
  await supabase.from("marketing_coupons").delete().eq("id", id);
}

// ---- Loyalty ----

export async function getLoyaltyPrograms(): Promise<MarketingLoyaltyProgramRow[]> {
  const { data } = await supabase.from("marketing_loyalty_programs").select("*, user:profiles!marketing_loyalty_programs_user_id_fkey(full_name, email)").order("total_earned", { ascending: false }).limit(100);
  return (data as unknown as MarketingLoyaltyProgramRow[]) ?? [];
}

export async function updateLoyaltyProgram(id: string, payload: Partial<MarketingLoyaltyProgramRow>): Promise<void> {
  await supabase.from("marketing_loyalty_programs").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

export async function getLoyaltyRewards(): Promise<MarketingLoyaltyRewardRow[]> {
  const { data } = await supabase.from("marketing_loyalty_rewards").select("*").order("points_required").limit(100);
  return (data as MarketingLoyaltyRewardRow[]) ?? [];
}

export async function createLoyaltyReward(payload: Partial<MarketingLoyaltyRewardRow>): Promise<MarketingLoyaltyRewardRow | null> {
  const { data } = await supabase.from("marketing_loyalty_rewards").insert(payload).select("*").maybeSingle();
  return (data as MarketingLoyaltyRewardRow) ?? null;
}

export async function deleteLoyaltyReward(id: string): Promise<void> {
  await supabase.from("marketing_loyalty_rewards").delete().eq("id", id);
}

export async function getLoyaltyTransactions(): Promise<MarketingLoyaltyTxnRow[]> {
  const { data } = await supabase.from("marketing_loyalty_transactions").select("*").order("created_at", { ascending: false }).limit(200);
  return (data as MarketingLoyaltyTxnRow[]) ?? [];
}

// ---- Referrals ----

export async function getReferrals(): Promise<MarketingReferralRow[]> {
  const { data } = await supabase.from("marketing_referrals").select("*, referrer:profiles!marketing_referrals_referrer_id_fkey(full_name, email)").order("created_at", { ascending: false }).limit(200);
  return (data as unknown as MarketingReferralRow[]) ?? [];
}

export async function createReferral(payload: Partial<MarketingReferralRow>): Promise<MarketingReferralRow | null> {
  const { data } = await supabase.from("marketing_referrals").insert(payload).select("*").maybeSingle();
  return (data as MarketingReferralRow) ?? null;
}

export async function updateReferral(id: string, payload: Partial<MarketingReferralRow>): Promise<void> {
  await supabase.from("marketing_referrals").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

// ---- Automation Workflows ----

export async function getWorkflows(): Promise<MarketingWorkflowRow[]> {
  const { data } = await supabase.from("marketing_automation_workflows").select("*").order("created_at", { ascending: false }).limit(100);
  return (data as MarketingWorkflowRow[]) ?? [];
}

export async function createWorkflow(payload: Partial<MarketingWorkflowRow>): Promise<MarketingWorkflowRow | null> {
  const { data } = await supabase.from("marketing_automation_workflows").insert(payload).select("*").maybeSingle();
  return (data as MarketingWorkflowRow) ?? null;
}

export async function updateWorkflow(id: string, payload: Partial<MarketingWorkflowRow>): Promise<void> {
  await supabase.from("marketing_automation_workflows").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

export async function deleteWorkflow(id: string): Promise<void> {
  await supabase.from("marketing_automation_workflows").delete().eq("id", id);
}

// ---- Social Accounts ----

export async function getSocialAccounts(): Promise<MarketingSocialAccountRow[]> {
  const { data } = await supabase.from("marketing_social_accounts").select("*").order("platform").limit(50);
  return (data as MarketingSocialAccountRow[]) ?? [];
}

export async function createSocialAccount(payload: Partial<MarketingSocialAccountRow>): Promise<MarketingSocialAccountRow | null> {
  const { data } = await supabase.from("marketing_social_accounts").insert(payload).select("*").maybeSingle();
  return (data as MarketingSocialAccountRow) ?? null;
}

export async function deleteSocialAccount(id: string): Promise<void> {
  await supabase.from("marketing_social_accounts").delete().eq("id", id);
}

// ---- Marketing Activity logging ----

export async function logMarketingActivity(entityType: string, entityId: string, activityType: string, description: string, metadata?: Record<string, unknown>): Promise<void> {
  await supabase.from("crm_activity_timeline").insert({
    entity_type: "note" as const,
    entity_id: entityId,
    activity_type: activityType,
    description: `[Marketing] ${description}`,
    metadata: { marketing_entity: entityType, ...(metadata ?? {}) },
  });
}
