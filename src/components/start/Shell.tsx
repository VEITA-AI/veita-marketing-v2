import Link from "next/link";
import { Check, ExternalLink } from "lucide-react";
import { VeitaLogo } from "@/components/site/VeitaLogo";
import { STEPS } from "./data";

/** Top bar: logo, and progress when there is a flow to show progress through. */
export function AppHeader({ activeIndex }: { activeIndex?: number }) {
  return (
    <header className="flex h-14 w-full shrink-0 items-center justify-between border-b border-[var(--border)] bg-background px-4 md:px-6">
      <div className="flex items-center gap-3">
        <Link href="/" aria-label="Veita home" className="leading-none">
          <VeitaLogo size={17} />
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-[11px] text-[var(--muted-fg)] transition-colors hover:text-[var(--foreground)] max-sm:hidden"
        >
          <ExternalLink className="h-3 w-3" />
          site
        </Link>
      </div>

      {activeIndex !== undefined && (
        <div className="flex items-center gap-3">
          <span className="text-[11.5px] text-[var(--muted-fg)]">
            Step {activeIndex + 1} of {STEPS.length}: {STEPS[activeIndex].label}
          </span>
          <div className="flex items-center gap-1.5 max-sm:hidden" aria-hidden>
            {STEPS.map((step, i) => (
              <span
                key={step.key}
                className="h-1.5 rounded-full transition-all"
                style={{
                  width: i === activeIndex ? 18 : 10,
                  background:
                    i < activeIndex
                      ? "var(--success)"
                      : i === activeIndex
                        ? "var(--primary)"
                        : "var(--border)",
                }}
              />
            ))}
          </div>
        </div>
      )}
    </header>
  );
}

/** Left rail: where the applicant is, and what happens afterwards. */
export function Sidebar({ activeIndex }: { activeIndex: number }) {
  return (
    <aside className="flex w-[280px] shrink-0 flex-col border-r border-[var(--border)] bg-background px-5 py-6 max-lg:hidden">
      <ol className="flex flex-col gap-1">
        {STEPS.map((step, i) => {
          const done = i < activeIndex;
          const active = i === activeIndex;
          return (
            <li
              key={step.key}
              aria-current={active ? "step" : undefined}
              className="flex items-center gap-2.5 px-3 py-2.5 text-[13px]"
              style={{
                color: active ? "var(--foreground)" : "var(--muted-fg)",
                fontWeight: active ? 500 : 400,
                ...(active && {
                  background: "rgba(54, 123, 192, 0.10)",
                  boxShadow: "inset 2px 0 0 0 var(--primary)",
                }),
              }}
            >
              <span
                className="flex h-4 w-4 items-center justify-center rounded-full text-[10px]"
                style={{
                  background: done
                    ? "rgba(58, 172, 204, 0.18)"
                    : "rgba(54, 123, 192, 0.14)",
                }}
              >
                {done ? (
                  <Check
                    className="h-2.5 w-2.5"
                    style={{ color: "var(--success)" }}
                  />
                ) : (
                  i + 1
                )}
              </span>
              {step.label}
            </li>
          );
        })}
      </ol>
      <p className="mt-auto px-3 text-[12px] leading-relaxed text-[var(--muted-fg)]">
        Afterwards, the Veita team reads what you wrote. We hold a live
        discussion before anyone joins Veita.
      </p>
    </aside>
  );
}
