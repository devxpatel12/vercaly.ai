import Link from "next/link";
import { Logo, LogoMark } from "@/components/layout/logo";
import { PrimaryCta } from "./auth-buttons";
import { NAV_LINKS } from "./navbar";

export function FinalCta() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-20 md:px-6 md:py-24">
      <div className="relative overflow-hidden rounded-3xl bg-primary px-6 py-14 text-center text-primary-foreground md:px-12 md:py-16">
        <LogoMark
          accent={false}
          className="pointer-events-none absolute -right-10 -top-16 size-80 text-white/10"
        />
        <h2 className="relative text-3xl font-bold tracking-tight text-balance sm:text-4xl">
          Ready to see how your resume scores?
        </h2>
        <p className="relative mx-auto mt-4 max-w-xl text-lg text-white/80">
          Upload it now and get your first analysis in about 15 seconds.
        </p>
        <div className="relative mt-8 flex justify-center">
          <PrimaryCta className="bg-white text-primary hover:bg-white/90" />
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="border-t bg-card">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-4 py-10 md:flex-row md:px-6">
        <div className="flex flex-col items-center gap-2 md:items-start">
          <Link href="/" aria-label="Vercaly.ai home">
            <Logo />
          </Link>
          <p className="text-sm text-muted-foreground">
            AI-powered resume analysis and job matching.
          </p>
        </div>
        <nav
          aria-label="Footer"
          className="flex flex-wrap justify-center gap-x-6 gap-y-2"
        >
          {NAV_LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              {l.label}
            </a>
          ))}
          <Link
            href="/sign-in"
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            Sign in
          </Link>
        </nav>
      </div>
    </footer>
  );
}
