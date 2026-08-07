import { supabase } from "@/lib/supabase";
import type {
  AIFeature,
  AIChatMessage,
  AIChatResponse,
  AIConversationRow,
  AIMessageRow,
  AIProviderType,
  AIProviderConfig,
  AIProviderRow,
  AIPromptRow,
} from "@/lib/types";
import { isFeatureEnabled } from "@/lib/featureFlags";

const MAX_RETRIES = 3;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;

let lastRequestTime = 0;
let requestCount = 0;

function checkRateLimit(): void {
  const now = Date.now();
  if (now - lastRequestTime > RATE_LIMIT_WINDOW_MS) {
    lastRequestTime = now;
    requestCount = 0;
  }
  requestCount++;
  if (requestCount > RATE_LIMIT_MAX_REQUESTS) {
    throw new Error("Rate limit exceeded. Please wait a moment before sending another message.");
  }
}

async function getActiveProvider(): Promise<AIProviderRow | null> {
  const { data } = await supabase
    .from("ai_providers")
    .select("*")
    .eq("is_active", true)
    .order("priority", { ascending: true })
    .limit(1)
    .maybeSingle();
  return (data as AIProviderRow) ?? null;
}

async function getSystemPrompt(feature: AIFeature, role: string, lang: "en" | "ar"): Promise<string> {
  const { data } = await supabase
    .from("ai_prompts")
    .select("*")
    .eq("feature", feature)
    .eq("is_active", true)
    .or(`role_scope.eq.all,role_scope.eq.${role}`)
    .eq("language", lang)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as AIPromptRow)?.system_prompt ?? "";
}

export interface CreateConversationOpts {
  feature: AIFeature;
  title?: string;
  metadata?: Record<string, unknown>;
}

export async function createConversation(opts: CreateConversationOpts, userId: string): Promise<AIConversationRow> {
  if (!userId) throw new Error("You must be signed in to start a conversation.");

  const provider = await getActiveProvider();
  const providerType: AIProviderType = provider?.provider_type ?? "mock";

  const { data, error } = await supabase
    .from("ai_conversations")
    .insert({
      user_id: userId,
      feature: opts.feature,
      provider_type: providerType,
      title: opts.title ?? "New Conversation",
      metadata: opts.metadata ?? {},
    })
    .select("*")
    .maybeSingle();

  if (error) throw error;
  return data as AIConversationRow;
}

export async function getConversations(feature?: AIFeature): Promise<AIConversationRow[]> {
  const { data, error } = await supabase
    .from("ai_conversations")
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(50);
  if (error) return [];
  const all = data as AIConversationRow[];
  return feature ? all.filter((c) => c.feature === feature) : all;
}

export async function getMessages(conversationId: string): Promise<AIMessageRow[]> {
  const { data, error } = await supabase
    .from("ai_messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  if (error) return [];
  return data as AIMessageRow[];
}

export async function archiveConversation(conversationId: string): Promise<void> {
  await supabase.from("ai_conversations").update({ status: "archived" }).eq("id", conversationId);
}

export async function deleteConversation(conversationId: string): Promise<void> {
  await supabase.from("ai_conversations").delete().eq("id", conversationId);
}

export interface SendMessageOpts {
  conversationId: string;
  content: string;
  feature: AIFeature;
  systemPromptOverride?: string;
  userRole: string;
  userId: string;
  lang: "en" | "ar";
}

export async function sendMessage(opts: SendMessageOpts): Promise<AIChatResponse & { messageRow: AIMessageRow }> {
  const flagKey = `ai_${opts.feature}`;
  const enabled = await isFeatureEnabled(flagKey);
  if (!enabled) throw new Error("This AI feature is currently disabled.");

  checkRateLimit();

  const systemPrompt = opts.systemPromptOverride ?? (await getSystemPrompt(opts.feature, opts.userRole, opts.lang));

  const existingMessages = await getMessages(opts.conversationId);
  const chatMessages: AIChatMessage[] = existingMessages.map((m) => ({
    role: m.role,
    content: m.content,
  }));
  chatMessages.push({ role: "user", content: opts.content });

  await supabase.from("ai_messages").insert({
    conversation_id: opts.conversationId,
    role: "user",
    content: opts.content,
  });

  const provider = await getActiveProvider();
  const model = provider?.model ?? "mock-standard";
  const config: AIProviderConfig = provider?.config ?? { temperature: 0.7, max_tokens: 2048 };
  const providerType: AIProviderType = provider?.provider_type ?? "mock";

  let lastError: Error | null = null;
  let response: AIChatResponse | null = null;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      if (providerType === "mock") {
        const { getProvider } = await import("./providerRegistry");
        const p = getProvider("mock");
        response = await p.chat({ messages: chatMessages, model, config, systemPrompt });
      } else {
        response = await callEdgeFunction({
          providerType,
          model,
          config,
          messages: chatMessages,
          systemPrompt,
        });
      }
      break;
    } catch (err) {
      lastError = err as Error;
      if (attempt < MAX_RETRIES - 1) {
        await new Promise((r) => setTimeout(r, 500 * Math.pow(2, attempt)));
      }
    }
  }

  if (!response) {
    if (lastError) throw lastError;
    throw new Error("AI service returned no response.");
  }

  const { data: msgRow } = await supabase
    .from("ai_messages")
    .insert({
      conversation_id: opts.conversationId,
      role: "assistant",
      content: response.content,
      prompt_tokens: response.usage.prompt_tokens,
      completion_tokens: response.usage.completion_tokens,
      total_tokens: response.usage.total_tokens,
      cost_usd: response.cost_usd,
      model: response.model,
    })
    .select("*")
    .maybeSingle();

  await supabase
    .from("ai_conversations")
    .update({
      total_prompt_tokens: (await getConvTokens(opts.conversationId)).prompt + response.usage.prompt_tokens,
      total_completion_tokens: (await getConvTokens(opts.conversationId)).completion + response.usage.completion_tokens,
      total_tokens: (await getConvTokens(opts.conversationId)).total + response.usage.total_tokens,
      estimated_cost_usd: (await getConvCost(opts.conversationId)) + response.cost_usd,
      updated_at: new Date().toISOString(),
    })
    .eq("id", opts.conversationId);

  return { ...response, messageRow: msgRow as AIMessageRow };
}

async function getConvTokens(conversationId: string): Promise<{ prompt: number; completion: number; total: number }> {
  const { data } = await supabase
    .from("ai_conversations")
    .select("total_prompt_tokens, total_completion_tokens, total_tokens")
    .eq("id", conversationId)
    .maybeSingle();
  const row = data as { total_prompt_tokens: number; total_completion_tokens: number; total_tokens: number } | null;
  return {
    prompt: row?.total_prompt_tokens ?? 0,
    completion: row?.total_completion_tokens ?? 0,
    total: row?.total_tokens ?? 0,
  };
}

async function getConvCost(conversationId: string): Promise<number> {
  const { data } = await supabase
    .from("ai_conversations")
    .select("estimated_cost_usd")
    .eq("id", conversationId)
    .maybeSingle();
  return (data as { estimated_cost_usd: number } | null)?.estimated_cost_usd ?? 0;
}

interface EdgeFunctionPayload {
  providerType: AIProviderType;
  model: string;
  config: AIProviderConfig;
  messages: AIChatMessage[];
  systemPrompt: string;
}

async function callEdgeFunction(payload: EdgeFunctionPayload): Promise<AIChatResponse> {
  const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-proxy`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`AI proxy error (${res.status}): ${errText}`);
  }

  const data = await res.json();
  if (data.error) throw new Error(data.error);

  return {
    content: data.content,
    model: data.model,
    usage: data.usage,
    cost_usd: data.cost_usd ?? 0,
  };
}
