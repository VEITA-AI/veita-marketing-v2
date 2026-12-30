import "server-only";
import { GoogleGenAI } from "@google/genai";
import { googleCredentials, googleProject } from "./google";

const geminiKey = () =>
  process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY ?? "";

export const CLAUDE_MODEL = "claude-opus-5";

/**
 * Gemini 2.5 Pro and 2.5 Flash shut down on 16 Oct 2026, so they are not an
 * option here.
 *
 * Probed against the Veita project (saga-496018) over Vertex: the Pro models
 * 404 — none are enabled on it — while 3.8/3.7/3.6 Flash and 3.5 Flash-Lite all
 * answer. 3.7 Flash is the default because it is the one Google positions for
 * agentic work. Override with GEMINI_MODEL; an id the project can't reach
 * returns a message saying exactly that.
 */
export const GEMINI_MODEL = process.env.GEMINI_MODEL ?? "gemini-3.7-flash";

/**
 * Two ways to reach Gemini:
 *
 *   - Vertex (Gemini Enterprise Agent Platform) with Application Default
 *     Credentials, which is what a GCP org that disallows API keys will have.
 *     Needs a project, no key; the SDK picks ADC up through
 *     google-auth-library — Vercel's identity (see google.ts), the metadata
 *     server on GCP, GOOGLE_APPLICATION_CREDENTIALS, or a local `gcloud auth application-default login`.
 *   - The Developer API with a plain key.
 *
 * A configured project wins, since it is the more locked-down path and the one
 * an org deliberately chose.
 */
const geminiReady = () => !!googleProject() || !!geminiKey();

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
  const project = googleProject();
  if (project) {
    return new GoogleGenAI({
      // `enterprise` is the current flag; `vertexai` is its legacy alias.
      enterprise: true,
      project,
      location: process.env.GOOGLE_CLOUD_LOCATION ?? "global",
      // No apiKey: that is what makes the SDK fall through to ADC.
      googleAuthOptions: { credentials: googleCredentials() },
    });
  }
  return new GoogleGenAI({ apiKey: geminiKey() });
}
