/** Interview rules the browser and the server both need to know. */

/** Most messages one applicant can send in an interview. */
export const MAX_APPLICANT_TURNS = 40;
/** With this many left, the agent recaps, so nobody is cut off mid-topic. */
export const WRAP_UP_TURNS = 5;

/** The agent always says this in its recap, which is how the page knows. */
export const RECAP_PHRASE = "what I understood";

type Turn = { role: "user" | "assistant"; content: string };

export const recapGiven = (messages: Turn[]) =>
  messages.some(
    (m) =>
      m.role === "assistant" &&
      m.content.toLowerCase().includes(RECAP_PHRASE.toLowerCase()),
  );

/** The starting brief opens after the recap, or when messages are running out. */
export const briefReady = (messages: Turn[]) =>
  recapGiven(messages) ||
  messages.filter((m) => m.role === "user").length >=
    MAX_APPLICANT_TURNS - WRAP_UP_TURNS;
