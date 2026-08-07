import type { AIProvider, AIChatParams, AIChatResponse, AIProviderType } from "@/lib/types";

function estimateCost(model: string, promptTokens: number, completionTokens: number): number {
  const pricing: Record<string, [number, number]> = {
    "gpt-4o-mini": [0.00015, 0.0006],
    "gpt-4o": [0.0025, 0.01],
    "gemini-1.5-flash": [0.000075, 0.0003],
    "gemini-1.5-pro": [0.00125, 0.005],
    "mock-standard": [0, 0],
  };
  const [promptRate, completionRate] = pricing[model] ?? [0, 0];
  return (promptTokens * promptRate + completionTokens * completionRate) / 1000;
}

function mockTokenCount(text: string): number {
  return Math.ceil(text.length / 4);
}

const MOCK_RESPONSES = [
  "I can help you with that. Based on the marketplace data, here's what I recommend — try refining your search to get more targeted results.",
  "Great question! Looking at the available options, there are several approaches you could take. Let me break them down for you step by step.",
  "I understand what you're looking for. The system currently supports this workflow. Would you like me to guide you through the process?",
  "Here's a summary of what I found: the marketplace has active listings matching your criteria. You can filter by category, price range, or brand.",
  "That's a common scenario. The best practice is to review your settings first, then make incremental adjustments. I can walk you through each option.",
  "Absolutely — I can assist with that. Based on current platform activity, things are running smoothly. Is there a specific area you'd like to dive deeper into?",
];

export class MockProvider implements AIProvider {
  readonly type: AIProviderType = "mock";
  readonly displayName = "Mock Provider (Dev)";

  async chat(params: AIChatParams): Promise<AIChatResponse> {
    await new Promise((r) => setTimeout(r, 300 + Math.random() * 400));

    const lastUserMsg = [...params.messages].reverse().find((m) => m.role === "user");
    const userText = lastUserMsg?.content ?? "";

    let content: string;
    if (/hello|hi|hey|سلام|مرحبا/i.test(userText)) {
      content = "Hello! I'm the AI assistant (running in mock mode for development). How can I help you today?";
    } else if (/search|find|look for|بحث|ابحث/i.test(userText)) {
      content = "I can help you search for products. Try describing what you're looking for — for example, 'cotton t-shirts under 200 EGP'. (Mock mode response)";
    } else if (/order|track|طلب|تتبع/i.test(userText)) {
      content = "I can help you track your order. Please provide your order number and I'll look up the current status. (Mock mode response)";
    } else {
      const idx = mockTokenCount(userText) % MOCK_RESPONSES.length;
      content = MOCK_RESPONSES[idx];
    }

    const promptTokens = mockTokenCount(params.systemPrompt ?? "") + params.messages.reduce((s, m) => s + mockTokenCount(m.content), 0);
    const completionTokens = mockTokenCount(content);
    const totalTokens = promptTokens + completionTokens;

    return {
      content,
      model: "mock-standard",
      usage: { prompt_tokens: promptTokens, completion_tokens: completionTokens, total_tokens: totalTokens },
      cost_usd: 0,
    };
  }
}

export { estimateCost };
