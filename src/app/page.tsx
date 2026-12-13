import type { Metadata } from "next";
import { FinalCta, Footer } from "@/components/landing/cta-footer";
import { Faq } from "@/components/landing/faq";
import { Features } from "@/components/landing/features";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Navbar } from "@/components/landing/navbar";
import { Pricing } from "@/components/landing/pricing";

export const metadata: Metadata = {
  title: { absolute: "Vercaly.ai: AI resume analysis & job matching" },
  description:
    "Upload your resume, get an instant AI score and concrete fixes, and find jobs that fit. Built for students and job seekers.",
  openGraph: {
    title: "Vercaly.ai: AI resume analysis & job matching",
    description:
      "Get an instant AI score for your resume, actionable fixes, and jobs that fit.",
    type: "website",
  },
};

export default function HomePage() {
  return (
    <>
      <Navbar />
      <main className="flex-1">
        <Hero />
        <Features />
        <HowItWorks />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </>
  );
}
