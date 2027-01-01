import type { Metadata } from "next";
import { SiteLayout } from "@/components/site/SiteLayout";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy | Veita",
  description: "What Veita collects during intake and how we use it.",
};

const SECTIONS = [
  {
    title: "What we collect",
    body: "Your name, email address and company, the answers, files and links you give us, and your conversation with Kyndred. Until you select “Begin the interview”, your answers are kept only in your own browser. Your browser remembers your place for up to 7 days, and you can clear it at any time.",
  },
  {
    title: "How we use it",
    body: "To prepare for a live discussion with you and to follow up by email. Kyndred is an AI agent. It asks questions and writes two summaries from what you share: a starting brief for you, if you ask for one, and a brief for our team. It does not decide who joins Veita. Our team does that, after talking with you.",
  },
  {
    title: "Who sees it",
    body: "The Veita team, including the person who may become your Sponsor. We do not sell it, and we do not use it to train Kyndred.",
  },
  {
    title: "Where it goes",
    body: "Your answers and files are stored privately with Google Cloud. An AI provider, Google or Anthropic, processes them and your conversation so Kyndred can read your files and reply. Either may handle it outside Canada.",
  },
];

export default function PrivacyPage() {
  return (
    <SiteLayout>
      <div className="mx-auto w-full max-w-3xl px-6 pb-24 pt-14 md:px-10 md:pt-20">
        <h1 className="font-display text-[34px] leading-tight md:text-[46px]">
          Privacy
        </h1>
        <p className="mt-4 text-[16px] leading-relaxed text-[var(--body-fg)]">
          This covers what you share with us through the intake at
          veita.ai/start.
        </p>
        {SECTIONS.map((s) => (
          <section key={s.title} className="mt-10">
            <h2 className="font-display text-[21px]">{s.title}</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-[var(--body-fg)]">
              {s.body}
            </p>
          </section>
        ))}
        <section className="mt-10">
          <h2 className="font-display text-[21px]">Your choices</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-[var(--body-fg)]">
            Email{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className="underline">
              {CONTACT_EMAIL}
            </a>{" "}
            to see, correct or delete what we hold about you.
          </p>
        </section>
      </div>
    </SiteLayout>
  );
}
