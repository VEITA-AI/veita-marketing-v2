import "server-only";
import { GoogleGenAI } from "@google/genai";

const geminiKey = () =>
  process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY ?? "";

const gcpProject = () =>
  process.env.GOOGLE_CLOUD_PROJECT ?? process.env.GCLOUD_PROJECT ?? "";

/**
 * Two ways to reach Gemini:
 *
 *   - Vertex (Gemini Enterprise Agent Platform) with Application Default
 *     Credentials, which is what a GCP org that disallows API keys will have.
 *     Needs a project, no key; the SDK picks ADC up through
 *     google-auth-library — the metadata server on GCP, GOOGLE_APPLICATION_
 *     CREDENTIALS, or a local `gcloud auth application-default login`.
 *   - The Developer API with a plain key.
 *
 * A configured project wins, since it is the more locked-down path and the one
 * an org deliberately chose.
 */
const geminiReady = () => !!gcpProject() || !!geminiKey();

/** Explicit choice wins; otherwise whichever provider is configured. */
export function resolveProvider(): "anthropic" | "gemini" | null {
  const choice = process.env.CHAT_PROVIDER?.toLowerCase();
  if (choice === "gemini") return geminiReady() ? "gemini" : null;
  if (choice === "anthropic")
    return process.env.ANTHROPIC_API_KEY ? "anthropic" : null;
  if (geminiReady()) return "gemini";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  return null;
}

/** Vertex + ADC when a project is configured, key auth otherwise. */
export function geminiClient(): GoogleGenAI {
  const project = gcpProject();
  if (project) {
    return new GoogleGenAI({
      // `enterprise` is the current flag; `vertexai` is its legacy alias.
      enterprise: true,
      project,
      location: process.env.GOOGLE_CLOUD_LOCATION ?? "global",
      // No apiKey: that is what makes the SDK fall through to ADC.
    });
  }
  return new GoogleGenAI({ apiKey: geminiKey() });
}
