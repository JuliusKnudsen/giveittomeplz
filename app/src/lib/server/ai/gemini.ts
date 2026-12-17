import "server-only";

export class AiNotConfiguredError extends Error {}
export class AiFailedError extends Error {}

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";
const API_REVISION = "2026-05-20";
const DEFAULT_MODEL = "gemini-4-hydrogen";

export const aiConfigured = () => Boolean(process.env.GEMINI_API_KEY);

/** Flattens untrusted text so it can sit inside a prompt as data. */
export function clipForPrompt(text: string, max: number): string {
  return text.replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim().slice(0, max);
}

/** Collects the text of an Interactions API response. Pure, for testing. */
export function responseText(response: unknown): string {
  const steps = ((response as { steps?: { type?: string; content?: { type?: string; text?: string }[] }[] } | null)?.steps ?? []);
  let text = "";
  for (const step of steps) {
    if (step.type !== "model_output") continue;
    for (const block of step.content ?? []) {
      if (block.type === "text" && typeof block.text === "string") text += block.text;
    }
  }
  return text;
}

/** Finds the first JSON object in text that may be wrapped in prose or a code fence. */
export function extractJsonObject(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

/**
 * Plain Gemini call with no tools (no Google Search grounding), so the answer is based only on the text we hand it
 * and may be stored. Never put secrets in the prompt. Throws AiNotConfiguredError / AiFailedError.
 */
export async function askGemini(prompt: string, fetchImpl: typeof fetch = fetch, timeoutMs = 20_000): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new AiNotConfiguredError("GEMINI_API_KEY is not set");

  let response: Response;
  try {
    response = await fetchImpl(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": apiKey, "api-revision": API_REVISION },
      body: JSON.stringify({ model: process.env.GEMINI_MODEL || DEFAULT_MODEL, input: prompt }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new AiFailedError("The AI service could not be reached");
  }
  if (!response.ok) throw new AiFailedError(`The AI service failed (status ${response.status})`);
  return responseText(await response.json().catch(() => null));
}
