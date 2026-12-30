import { CONTACT_EMAIL } from "@/lib/site";
import { AppHeader } from "./Shell";

/** Shown in place of the form when answers can't be saved or read. */
export function IntakePaused() {
  return (
    <div className="flex min-h-screen w-full flex-col bg-background text-foreground">
      <AppHeader />
      <main className="mx-auto w-full max-w-3xl px-5 py-16 md:px-8">
        <h1 className="font-display text-[30px] leading-tight">
          Online intake is paused
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-[var(--body-fg)]">
          Email us a few lines about your plan or your business, and we will
          take it from there.
        </p>
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="mt-6 inline-block text-[18px] underline underline-offset-4"
        >
          {CONTACT_EMAIL}
        </a>
      </main>
    </div>
  );
}
