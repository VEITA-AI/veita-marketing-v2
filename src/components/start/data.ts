export type Track = "startup" | "existing";

export type ChatMessage = { role: "user" | "assistant"; content: string };

/** The steps both tracks go through, in order. */
export const STEPS = [
  { key: "you", label: "About you" },
  { key: "business", label: "Your business" },
  { key: "links", label: "Files and links" },
  { key: "interview", label: "Interview" },
] as const;

export type StepKey = (typeof STEPS)[number]["key"];

export const TRACK_PROMPT: ChatMessage = {
  role: "assistant",
  content: "Which of these describes you better? It changes what we ask next.",
};

export const STARTUP_GREETING: ChatMessage = {
  role: "assistant",
  content:
    "Welcome. We'll start with who you are and what you're building, and then the interview.",
};

export const EXISTING_GREETING: ChatMessage = {
  role: "assistant",
  content:
    "Welcome. We'll start with how the business runs today and what costs you the most time, and then the interview.",
};
