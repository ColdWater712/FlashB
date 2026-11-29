import "server-only";
import type { Profile } from "@/lib/types";

/**
 * AI Orchestrator: memakai Groq (free tier), fallback ke null (ringkasan deterministik).
 * AI hanya memparse teks bebas dan menulis penjelasan; jam selalu dihitung mesin deterministik.
 */

type Provider = "groq";
export interface AiResult {
  text: string;
  provider: Provider;
}

const TIMEOUT_MS = 9000;

async function groq(prompt: string, json: boolean): Promise<string | null> {
  const key = process.env.GROQ_API_KEY;
  if (!key) return null;
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: process.env.GROQ_MODEL ?? "openai/gpt-oss-120b",
      temperature: 0.3,
      max_completion_tokens: 800,
      // gpt-oss adalah model penalaran: penalaran singkat, dan jangan ikut dikirim di jawaban.
      reasoning_effort: "low",
      include_reasoning: false,
      messages: [{ role: "user", content: prompt }],
      ...(json ? { response_format: { type: "json_object" } } : {}),
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`groq ${res.status}`);
  const data = await res.json();
  return data?.choices?.[0]?.message?.content ?? null;
}

export async function askAi(prompt: string, _mode?: Profile["ai_mode"], json = false): Promise<AiResult | null> {
  void _mode;
  try {
    const text = await groq(prompt, json);
    if (text) return { text: text.trim(), provider: "groq" };
  } catch {
    // limit (429), timeout, atau jaringan: fallback ke ringkasan deterministik
  }
  return null;
}

export function isAiConfigured() {
  return Boolean(process.env.GROQ_API_KEY);
}
