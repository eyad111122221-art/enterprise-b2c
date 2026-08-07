import type { AIProvider, AIChatParams, AIChatResponse, AIProviderType } from "@/lib/types";
import { estimateCost } from "./MockProvider";

interface GeminiCandidate {
  content: { parts: Array<{ text: string }> };
}
interface GeminiUsageMetadata {
  promptTokenCount: number;
  candidatesTokenCount: number;
  totalTokenCount: number;
}
interface GeminiResponse {
  candidates: GeminiCandidate[];
  usageMetadata: GeminiUsageMetadata;
}

export class GeminiProvider implements AIProvider {
  readonly type: AIProviderType = "gemini";
  readonly displayName = "Google Gemini";

  constructor(private apiKey: string) {}

  async chat(params: AIChatParams): Promise<AIChatResponse> {
    const systemInstruction = params.systemPrompt
      ? { parts: [{ text: params.systemPrompt }] }
      : undefined;

    const contents = params.messages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${params.model}:generateContent?key=${this.apiKey}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents,
        systemInstruction,
        generationConfig: {
          temperature: params.config.temperature,
          maxOutputTokens: params.config.max_tokens,
          topP: params.config.top_p ?? 1,
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errText}`);
    }

    const data = (await res.json()) as GeminiResponse;
    const content = data.candidates[0]?.content?.parts?.[0]?.text ?? "";
    const promptTokens = data.usageMetadata?.promptTokenCount ?? 0;
    const completionTokens = data.usageMetadata?.candidatesTokenCount ?? 0;
    const totalTokens = data.usageMetadata?.totalTokenCount ?? promptTokens + completionTokens;

    return {
      content,
      model: params.model,
      usage: { prompt_tokens: promptTokens, completion_tokens: completionTokens, total_tokens: totalTokens },
      cost_usd: estimateCost(params.model, promptTokens, completionTokens),
    };
  }
}
