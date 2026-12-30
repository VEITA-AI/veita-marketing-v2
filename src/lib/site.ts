export type NavItem = { href: string; label: string };

/** Primary section navigation, in the order it appears in the header. */
export const NAV_ITEMS: NavItem[] = [
  { href: "/studio", label: "Studio" },
  { href: "/kyndred", label: "Kyndred" },
  { href: "/kyn", label: "Kyn" },
  { href: "/saga", label: "Saga" },
  { href: "/origin", label: "Origin" },
  { href: "/transform", label: "Transform" },
];

export const CTA_LABEL = "Start a conversation";
export const CTA_HREF = "/start";

/** The public contact address. Change it here and it changes everywhere. */
export const CONTACT_EMAIL = "hello@veita.com";

/** Used beneath every closing CTA headline. */
export const AGENT_BLURB =
  "Tell our onboarding agent about your plan or your business. It gets you and our team ready for a live discussion.";

export const FOOTER_BLURB =
  "One system, two doors. Origin for what's being built. Transform for what already runs.";
