import "server-only";
import type { Profile } from "@/lib/types";

/**
 * AI Orchestrator (DPPL §4.3): Gemini (free tier) → Groq (fallback) → null.
 * AI hanya memparse teks bebas dan menulis penjelasan; jam selalu dihitung mesin deterministik.
 */

type Provider = "gemini" | "groq";
export interface AiResult {
  text: string;
  provider: Provider;
}

const TIMEOUT_MS = 9000;

async function gemini(prompt: string, json: boolean): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const model = process.env.GEMINI_MODEL ?? "gemini-2.5-flash";
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 400, responseMimeType: json ? "application/json" : "text/plain" },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`gemini ${res.status}`);
  const data = await res.json();
  return data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") || null;
}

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

export async function askAi(prompt: string, mode: Profile["ai_mode"], json = false): Promise<AiResult | null> {
  if (mode === "OFFLINE") return null;
  const chain: [Provider, typeof gemini][] = mode === "GEMINI" ? [["gemini", gemini]] : [["gemini", gemini], ["groq", groq]];
  for (const [provider, call] of chain) {
    try {
      const text = await call(prompt, json);
      if (text) return { text: text.trim(), provider };
    } catch {
      // limit (429), timeout, atau jaringan: lanjut ke penyedia berikutnya
    }
  }
  return null;
}

export function isAiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY);
}
