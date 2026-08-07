import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

interface RequestPayload {
  providerType: "openai" | "gemini";
  model: string;
  config: { temperature: number; max_tokens: number; top_p?: number };
  messages: ChatMessage[];
  systemPrompt: string;
}

function estimateCost(model: string, promptTokens: number, completionTokens: number): number {
  const pricing: Record<string, [number, number]> = {
    "gpt-4o-mini": [0.00015, 0.0006],
    "gpt-4o": [0.0025, 0.01],
    "gemini-1.5-flash": [0.000075, 0.0003],
    "gemini-1.5-pro": [0.00125, 0.005],
  };
  const [promptRate, completionRate] = pricing[model] ?? [0, 0];
  return (promptTokens * promptRate + completionTokens * completionRate) / 1000;
}

async function callOpenAI(apiKey: string, payload: RequestPayload) {
  const messages = [];
  if (payload.systemPrompt) {
    messages.push({ role: "system", content: payload.systemPrompt });
  }
  for (const m of payload.messages) {
    messages.push({ role: m.role, content: m.content });
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: payload.model,
      messages,
      temperature: payload.config.temperature,
      max_tokens: payload.config.max_tokens,
      top_p: payload.config.top_p ?? 1,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI API error (${res.status}): ${errText}`);
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content ?? "";
  const usage = data.usage ?? { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 };

  return {
    content,
    model: data.model ?? payload.model,
    usage,
    cost_usd: estimateCost(payload.model, usage.prompt_tokens, usage.completion_tokens),
  };
}

async function callGemini(apiKey: string, payload: RequestPayload) {
  const systemInstruction = payload.systemPrompt
    ? { parts: [{ text: payload.systemPrompt }] }
    : undefined;

  const contents = payload.messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${payload.model}:generateContent?key=${apiKey}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents,
      systemInstruction,
      generationConfig: {
        temperature: payload.config.temperature,
        maxOutputTokens: payload.config.max_tokens,
        topP: payload.config.top_p ?? 1,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText}`);
  }

  const data = await res.json();
  const content = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  const promptTokens = data.usageMetadata?.promptTokenCount ?? 0;
  const completionTokens = data.usageMetadata?.candidatesTokenCount ?? 0;
  const totalTokens = data.usageMetadata?.totalTokenCount ?? promptTokens + completionTokens;

  return {
    content,
    model: payload.model,
    usage: { prompt_tokens: promptTokens, completion_tokens: completionTokens, total_tokens: totalTokens },
    cost_usd: estimateCost(payload.model, promptTokens, completionTokens),
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const payload = (await req.json()) as RequestPayload;

    if (!payload.providerType || !payload.model || !payload.messages) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: providerType, model, messages" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    let apiKey: string | undefined;
    let result;

    if (payload.providerType === "openai") {
      apiKey = Deno.env.get("OPENAI_API_KEY");
      if (!apiKey) {
        return new Response(
          JSON.stringify({ error: "OpenAI API key not configured on the server." }),
          { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      result = await callOpenAI(apiKey, payload);
    } else if (payload.providerType === "gemini") {
      apiKey = Deno.env.get("GEMINI_API_KEY");
      if (!apiKey) {
        return new Response(
          JSON.stringify({ error: "Gemini API key not configured on the server." }),
          { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      result = await callGemini(apiKey, payload);
    } else {
      return new Response(
        JSON.stringify({ error: `Unsupported provider: ${payload.providerType}` }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message ?? "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
