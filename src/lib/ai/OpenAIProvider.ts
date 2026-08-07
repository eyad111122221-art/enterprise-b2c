import type { AIProvider, AIChatParams, AIChatResponse, AIProviderType } from "@/lib/types";
import { estimateCost } from "./MockProvider";

interface OpenAIChoice {
  message: { role: string; content: string };
}
interface OpenAIUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}
interface OpenAIResponse {
  choices: OpenAIChoice[];
  usage: OpenAIUsage;
  model: string;
}

export class OpenAIProvider implements AIProvider {
  readonly type: AIProviderType = "openai";
  readonly displayName = "OpenAI";

  constructor(private apiKey: string) {}

  async chat(params: AIChatParams): Promise<AIChatResponse> {
    const messages = [];
    if (params.systemPrompt) {
      messages.push({ role: "system", content: params.systemPrompt });
    }
    for (const m of params.messages) {
      messages.push({ role: m.role, content: m.content });
    }

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: params.model,
        messages,
        temperature: params.config.temperature,
        max_tokens: params.config.max_tokens,
        top_p: params.config.top_p ?? 1,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`OpenAI API error (${res.status}): ${errText}`);
    }

    const data = (await res.json()) as OpenAIResponse;
    const content = data.choices[0]?.message?.content ?? "";
    const usage = data.usage;

    return {
      content,
      model: data.model,
      usage,
      cost_usd: estimateCost(params.model, usage.prompt_tokens, usage.completion_tokens),
    };
  }
}
