import { supabase } from "@/lib/supabase";
import type {
  CRMLeadRow,
  CRMLeadActivityRow,
  CRMCompanyRow,
  CRMPipelineDealRow,
  CRMPipelineStageRow,
  CRMTaskRow,
  CRMNoteRow,
  CRMMeetingRow,
  CRMCustomerHealthRow,
  CRMTicketRow,
  CRMTicketMessageRow,
  CRMSegmentRow,
  CRMActivityTimelineRow,
  CRMContactPersonRow,
  CRMContractRow,
  CRMLeadSourceRow,
  LeadStatus,
  CRMEntityType,
} from "@/lib/types";

// ---- Activity Timeline ----

export async function logActivity(
  entityType: CRMEntityType,
  entityId: string,
  activityType: string,
  description: string,
  metadata?: Record<string, unknown>,
  actorId?: string,
): Promise<void> {
  await supabase.from("crm_activity_timeline").insert({
    entity_type: entityType,
    entity_id: entityId,
    activity_type: activityType,
    description,
    metadata: metadata ?? {},
    actor_id: actorId ?? null,
  });
}

export async function getActivityTimeline(entityType: CRMEntityType, entityId: string): Promise<CRMActivityTimelineRow[]> {
  const { data } = await supabase
    .from("crm_activity_timeline")
    .select("*")
    .eq("entity_type", entityType)
    .eq("entity_id", entityId)
    .order("created_at", { ascending: false })
    .limit(50);
  return (data as CRMActivityTimelineRow[]) ?? [];
}

export async function getRecentActivity(limit = 20): Promise<CRMActivityTimelineRow[]> {
  const { data } = await supabase
    .from("crm_activity_timeline")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data as CRMActivityTimelineRow[]) ?? [];
}

// ---- Lead Sources ----

export async function getLeadSources(): Promise<CRMLeadSourceRow[]> {
  const { data } = await supabase.from("crm_lead_sources").select("*").eq("is_active", true).order("name");
  return (data as CRMLeadSourceRow[]) ?? [];
}

// ---- Leads ----

export async function getLeads(status?: LeadStatus): Promise<CRMLeadRow[]> {
  let q = supabase.from("crm_leads").select("*").order("created_at", { ascending: false }).limit(100);
  if (status) q = q.eq("status", status);
  const { data } = await q;
  return (data as CRMLeadRow[]) ?? [];
}

export async function getLead(id: string): Promise<CRMLeadRow | null> {
  const { data } = await supabase.from("crm_leads").select("*").eq("id", id).maybeSingle();
  return (data as CRMLeadRow) ?? null;
}

export async function createLead(payload: Partial<CRMLeadRow>): Promise<CRMLeadRow | null> {
  const { data } = await supabase.from("crm_leads").insert(payload).select("*").maybeSingle();
  if (data) {
    void logActivity("lead", (data as CRMLeadRow).id, "created", `Lead created: ${(data as CRMLeadRow).first_name} ${(data as CRMLeadRow).last_name}`);
  }
  return (data as CRMLeadRow) ?? null;
}

export async function updateLead(id: string, payload: Partial<CRMLeadRow>): Promise<void> {
  await supabase.from("crm_leads").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
  if (payload.status) {
    void logActivity("lead", id, "status_change", `Lead status changed to ${payload.status}`);
  }
}

export async function deleteLead(id: string): Promise<void> {
  await supabase.from("crm_leads").delete().eq("id", id);
}

export async function getLeadActivities(leadId: string): Promise<CRMLeadActivityRow[]> {
  const { data } = await supabase
    .from("crm_lead_activities")
    .select("*")
    .eq("lead_id", leadId)
    .order("created_at", { ascending: false })
    .limit(30);
  return (data as CRMLeadActivityRow[]) ?? [];
}

export async function addLeadActivity(leadId: string, activityType: string, description: string, metadata?: Record<string, unknown>): Promise<void> {
  await supabase.from("crm_lead_activities").insert({ lead_id: leadId, activity_type: activityType, description, metadata: metadata ?? {} });
  await supabase.from("crm_leads").update({ last_activity_at: new Date().toISOString() }).eq("id", leadId);
  void logActivity("lead", leadId, activityType, description, metadata);
}

// ---- Companies ----

export async function getCompanies(type?: string): Promise<CRMCompanyRow[]> {
  let q = supabase.from("crm_companies").select("*").order("created_at", { ascending: false }).limit(100);
  if (type) q = q.eq("company_type", type);
  const { data } = await q;
  return (data as CRMCompanyRow[]) ?? [];
}

export async function getCompany(id: string): Promise<CRMCompanyRow | null> {
  const { data } = await supabase.from("crm_companies").select("*").eq("id", id).maybeSingle();
  return (data as CRMCompanyRow) ?? null;
}

export async function createCompany(payload: Partial<CRMCompanyRow>): Promise<CRMCompanyRow | null> {
  const { data } = await supabase.from("crm_companies").insert(payload).select("*").maybeSingle();
  if (data) {
    void logActivity("company", (data as CRMCompanyRow).id, "created", `Company created: ${(data as CRMCompanyRow).name}`);
  }
  return (data as CRMCompanyRow) ?? null;
}

export async function updateCompany(id: string, payload: Partial<CRMCompanyRow>): Promise<void> {
  await supabase.from("crm_companies").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

export async function deleteCompany(id: string): Promise<void> {
  await supabase.from("crm_companies").delete().eq("id", id);
}

export async function getContactPersons(companyId: string): Promise<CRMContactPersonRow[]> {
  const { data } = await supabase.from("crm_contact_persons").select("*").eq("company_id", companyId).order("is_primary", { ascending: false });
  return (data as CRMContactPersonRow[]) ?? [];
}

export async function getContracts(companyId: string): Promise<CRMContractRow[]> {
  const { data } = await supabase.from("crm_contracts").select("*").eq("company_id", companyId).order("created_at", { ascending: false });
  return (data as CRMContractRow[]) ?? [];
}

// ---- Pipeline ----

export async function getPipelineStages(): Promise<CRMPipelineStageRow[]> {
  const { data } = await supabase.from("crm_pipeline_stages").select("*").order("sort_order", { ascending: true });
  return (data as CRMPipelineStageRow[]) ?? [];
}

export async function getPipelineDeals(): Promise<CRMPipelineDealRow[]> {
  const { data } = await supabase.from("crm_pipeline_deals").select("*").eq("is_archived", false).order("created_at", { ascending: false });
  return (data as CRMPipelineDealRow[]) ?? [];
}

export async function createDeal(payload: Partial<CRMPipelineDealRow>): Promise<CRMPipelineDealRow | null> {
  const { data } = await supabase.from("crm_pipeline_deals").insert(payload).select("*").maybeSingle();
  if (data) {
    void logActivity("deal", (data as CRMPipelineDealRow).id, "created", `Deal created: ${(data as CRMPipelineDealRow).title}`);
  }
  return (data as CRMPipelineDealRow) ?? null;
}

export async function updateDeal(id: string, payload: Partial<CRMPipelineDealRow>): Promise<void> {
  await supabase.from("crm_pipeline_deals").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
  if (payload.stage_id) {
    void logActivity("deal", id, "stage_change", `Deal moved to new stage`, { stage_id: payload.stage_id });
  }
}

export async function deleteDeal(id: string): Promise<void> {
  await supabase.from("crm_pipeline_deals").delete().eq("id", id);
}

// ---- Tasks ----

export async function getTasks(status?: string): Promise<CRMTaskRow[]> {
  let q = supabase.from("crm_tasks").select("*").order("due_date", { ascending: true, nullsFirst: false }).limit(100);
  if (status) q = q.eq("status", status);
  const { data } = await q;
  return (data as CRMTaskRow[]) ?? [];
}

export async function createTask(payload: Partial<CRMTaskRow>): Promise<CRMTaskRow | null> {
  const { data } = await supabase.from("crm_tasks").insert(payload).select("*").maybeSingle();
  if (data) {
    void logActivity("task", (data as CRMTaskRow).id, "created", `Task created: ${(data as CRMTaskRow).title}`);
  }
  return (data as CRMTaskRow) ?? null;
}

export async function updateTask(id: string, payload: Partial<CRMTaskRow>): Promise<void> {
  await supabase.from("crm_tasks").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
  if (payload.status === "completed") {
    await supabase.from("crm_tasks").update({ completed_at: new Date().toISOString() }).eq("id", id);
    void logActivity("task", id, "completed", `Task completed`);
  }
}

export async function deleteTask(id: string): Promise<void> {
  await supabase.from("crm_tasks").delete().eq("id", id);
}

// ---- Notes ----

export async function getNotes(entityType: "lead" | "deal" | "company" | "ticket", entityId: string): Promise<CRMNoteRow[]> {
  const { data } = await supabase
    .from("crm_notes")
    .select("*")
    .eq(`${entityType}_id`, entityId)
    .order("created_at", { ascending: false })
    .limit(50);
  return (data as CRMNoteRow[]) ?? [];
}

export async function createNote(payload: Partial<CRMNoteRow>): Promise<CRMNoteRow | null> {
  const { data } = await supabase.from("crm_notes").insert(payload).select("*").maybeSingle();
  return (data as CRMNoteRow) ?? null;
}

export async function deleteNote(id: string): Promise<void> {
  await supabase.from("crm_notes").delete().eq("id", id);
}

// ---- Meetings ----

export async function getMeetings(): Promise<CRMMeetingRow[]> {
  const { data } = await supabase.from("crm_meetings").select("*").order("start_time", { ascending: false }).limit(50);
  return (data as CRMMeetingRow[]) ?? [];
}

export async function createMeeting(payload: Partial<CRMMeetingRow>): Promise<CRMMeetingRow | null> {
  const { data } = await supabase.from("crm_meetings").insert(payload).select("*").maybeSingle();
  if (data) {
    void logActivity("meeting", (data as CRMMeetingRow).id, "scheduled", `Meeting scheduled: ${(data as CRMMeetingRow).title}`);
  }
  return (data as CRMMeetingRow) ?? null;
}

export async function updateMeeting(id: string, payload: Partial<CRMMeetingRow>): Promise<void> {
  await supabase.from("crm_meetings").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

export async function deleteMeeting(id: string): Promise<void> {
  await supabase.from("crm_meetings").delete().eq("id", id);
}

// ---- Customer Health ----

export async function getCustomerHealth(): Promise<CRMCustomerHealthRow[]> {
  const { data } = await supabase
    .from("crm_customer_health")
    .select("*, company:crm_companies!inner(id,name,company_type,account_status)")
    .order("health_score", { ascending: true })
    .limit(50);
  return (data as unknown as CRMCustomerHealthRow[]) ?? [];
}

export async function updateCustomerHealth(companyId: string, payload: Partial<CRMCustomerHealthRow>): Promise<void> {
  const existing = await supabase.from("crm_customer_health").select("id").eq("company_id", companyId).maybeSingle();
  if (existing.data) {
    await supabase.from("crm_customer_health").update({ ...payload, updated_at: new Date().toISOString() }).eq("company_id", companyId);
  } else {
    await supabase.from("crm_customer_health").insert({ company_id: companyId, ...payload });
  }
}

// ---- Tickets ----

export async function getTickets(status?: string): Promise<CRMTicketRow[]> {
  let q = supabase.from("crm_tickets").select("*").order("created_at", { ascending: false }).limit(100);
  if (status) q = q.eq("status", status);
  const { data } = await q;
  return (data as CRMTicketRow[]) ?? [];
}

export async function getTicket(id: string): Promise<CRMTicketRow | null> {
  const { data } = await supabase.from("crm_tickets").select("*").eq("id", id).maybeSingle();
  return (data as CRMTicketRow) ?? null;
}

export async function createTicket(payload: Partial<CRMTicketRow>): Promise<CRMTicketRow | null> {
  const { data } = await supabase.from("crm_tickets").insert(payload).select("*").maybeSingle();
  if (data) {
    void logActivity("ticket", (data as CRMTicketRow).id, "created", `Ticket created: ${(data as CRMTicketRow).subject}`);
  }
  return (data as CRMTicketRow) ?? null;
}

export async function updateTicket(id: string, payload: Partial<CRMTicketRow>): Promise<void> {
  await supabase.from("crm_tickets").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
  if (payload.status) {
    void logActivity("ticket", id, "status_change", `Ticket status changed to ${payload.status}`);
    if (payload.status === "resolved" || payload.status === "closed") {
      await supabase.from("crm_tickets").update({ resolved_at: new Date().toISOString() }).eq("id", id);
    }
  }
}

export async function getTicketMessages(ticketId: string): Promise<CRMTicketMessageRow[]> {
  const { data } = await supabase
    .from("crm_ticket_messages")
    .select("*")
    .eq("ticket_id", ticketId)
    .order("created_at", { ascending: true });
  return (data as CRMTicketMessageRow[]) ?? [];
}

export async function addTicketMessage(ticketId: string, content: string, isInternal = false): Promise<void> {
  await supabase.from("crm_ticket_messages").insert({ ticket_id: ticketId, content, is_internal: isInternal });
}

// ---- Segments ----

export async function getSegments(): Promise<CRMSegmentRow[]> {
  const { data } = await supabase.from("crm_segments").select("*").eq("is_active", true).order("name");
  return (data as CRMSegmentRow[]) ?? [];
}
