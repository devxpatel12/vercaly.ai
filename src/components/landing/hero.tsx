import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { PrimaryCta } from "./auth-buttons";
import { ProductPreview } from "./product-preview";

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      {/* soft background */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-40 left-1/2 size-[640px] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:56px_56px] opacity-40 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
      </div>

      <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 pb-32 pt-14 md:px-6 md:pt-20 lg:grid-cols-[1.05fr_1fr] lg:gap-10">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-sm font-medium text-primary shadow-xs">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden /> AI career
            copilot for students & job seekers
          </span>
          <h1 className="mt-6 text-4xl font-bold tracking-tight text-balance sm:text-5xl lg:text-[3.5rem] lg:leading-[1.05]">
            Know where your resume stands.{" "}
            <span className="text-primary">Get matched to jobs that fit.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">
            Upload your resume and get an instant AI score, concrete fixes you can apply
            today, and a clear view of the skills you need for the roles you want.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <PrimaryCta />
            <Link
              href="#how-it-works"
              className={buttonVariants({ variant: "outline", size: "lg" })}
            >
              See how it works <ArrowRight aria-hidden />
            </Link>
          </div>

          <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            {["Free to start", "PDF & DOCX", "Private by default"].map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <Check className="size-4 text-success" aria-hidden /> {t}
              </li>
            ))}
          </ul>
        </div>

        <ProductPreview className="lg:ml-auto lg:max-w-[560px]" />
      </div>
    </section>
  );
}
