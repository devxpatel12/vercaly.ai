import { SectionHeading } from "./features";

const STEPS = [
  {
    n: "1",
    title: "Upload your resume",
    body: "Drop in a PDF or DOCX. We extract the text and show you exactly what the AI will read.",
  },
  {
    n: "2",
    title: "Get your analysis",
    body: "In about 15 seconds you get a score, strengths, weaknesses and a prioritized list of fixes.",
  },
  {
    n: "3",
    title: "Find roles that fit",
    body: "Browse and filter jobs, then use your skills and score to focus on the ones worth your time.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="border-y bg-card">
      <div className="mx-auto max-w-6xl px-4 py-20 md:px-6 md:py-28">
        <SectionHeading
          eyebrow="How it works"
          title="From upload to shortlist in three steps"
        />
        <ol className="relative mt-14 grid gap-10 md:grid-cols-3 md:gap-8">
          <div
            aria-hidden
            className="absolute left-[16%] right-[16%] top-6 hidden h-px bg-gradient-to-r from-transparent via-border to-transparent md:block"
          />
          {STEPS.map((s) => (
            <li key={s.n} className="relative text-center">
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground shadow-lg shadow-primary/25">
                {s.n}
              </span>
              <h3 className="mt-5 text-lg font-semibold">{s.title}</h3>
              <p className="mx-auto mt-2 max-w-xs text-[15px] leading-relaxed text-muted-foreground">
                {s.body}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
