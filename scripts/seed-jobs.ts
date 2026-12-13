/**
 * Seeds sample job listings for development. Idempotent (upserts by source + externalId).
 * Companies are fictional. Seeded jobs have no owner, so the API treats them as read-only.
 *
 *   npm run seed:jobs
 */
import mongoose from "mongoose";
import { connectDB } from "@/server/db/connect";
import { Job } from "@/server/db/models/job";
import { approxUsd } from "@/lib/salary";
import { normalizeSkills } from "@/lib/skills";
import type { JobType, WorkMode } from "@/lib/constants";

type Role = {
  title: string;
  skills: string[];
  salary: [number, number];
  blurb: string;
  reqs: string[];
};

const ROLES: Role[] = [
  {
    title: "Frontend Developer",
    skills: ["react", "typescript", "html/css", "tailwind"],
    salary: [70000, 105000],
    blurb:
      "Build fast, accessible interfaces for our customer-facing web app and own features end to end.",
    reqs: [
      "2+ years building production React apps",
      "Strong TypeScript and CSS fundamentals",
      "Care for accessibility and performance",
    ],
  },
  {
    title: "Backend Engineer",
    skills: ["node", "postgres", "rest apis", "docker"],
    salary: [80000, 120000],
    blurb:
      "Design reliable APIs and data pipelines that power our product, with a focus on correctness and observability.",
    reqs: [
      "Experience designing REST APIs",
      "Solid SQL and data modeling",
      "Comfortable with automated testing",
    ],
  },
  {
    title: "Full-Stack Engineer",
    skills: ["next.js", "react", "node", "mongodb"],
    salary: [85000, 125000],
    blurb:
      "Ship product features across the stack in a small team that values quick iteration and clear ownership.",
    reqs: [
      "Experience with React and Node.js",
      "Can take a feature from idea to production",
      "Good written communication",
    ],
  },
  {
    title: "Data Analyst",
    skills: ["sql", "excel", "tableau", "python"],
    salary: [55000, 85000],
    blurb:
      "Turn raw product and business data into dashboards and insights that guide weekly decisions.",
    reqs: [
      "Strong SQL",
      "Experience with a BI tool such as Tableau or Power BI",
      "Ability to explain findings to non-technical teams",
    ],
  },
  {
    title: "Data Engineer",
    skills: ["python", "sql", "kafka", "aws"],
    salary: [90000, 135000],
    blurb:
      "Own the pipelines and warehouse that feed analytics and machine learning across the company.",
    reqs: [
      "Python and SQL proficiency",
      "Experience with batch or streaming pipelines",
      "Familiarity with a major cloud",
    ],
  },
  {
    title: "Machine Learning Engineer",
    skills: ["python", "machine learning", "deep learning", "docker"],
    salary: [100000, 150000],
    blurb:
      "Train, evaluate and deploy models that improve ranking and personalisation in production.",
    reqs: [
      "Hands-on ML experience in Python",
      "Understanding of model evaluation",
      "Experience shipping models to production",
    ],
  },
  {
    title: "DevOps Engineer",
    skills: ["kubernetes", "terraform", "aws", "ci/cd"],
    salary: [90000, 130000],
    blurb:
      "Improve deployment speed and reliability by automating infrastructure and building self-serve tooling.",
    reqs: [
      "Infrastructure as code experience",
      "Kubernetes in production",
      "On-call and incident response mindset",
    ],
  },
  {
    title: "Security Analyst",
    skills: ["linux", "python", "aws"],
    salary: [75000, 110000],
    blurb:
      "Monitor, triage and investigate security events, and help engineering teams fix root causes.",
    reqs: [
      "Knowledge of common attack techniques",
      "Experience with logging and detection tooling",
      "Curiosity and attention to detail",
    ],
  },
  {
    title: "Mobile Developer",
    skills: ["react native", "typescript", "git"],
    salary: [75000, 115000],
    blurb:
      "Build and polish our cross-platform mobile app used by thousands of people every day.",
    reqs: [
      "Experience shipping a mobile app",
      "Strong JavaScript or TypeScript",
      "Eye for smooth interactions",
    ],
  },
  {
    title: "QA Engineer",
    skills: ["javascript", "ci/cd", "agile"],
    salary: [60000, 90000],
    blurb:
      "Own our test strategy, write automated checks, and help the team release with confidence.",
    reqs: [
      "Experience with test automation",
      "Ability to reason about edge cases",
      "Clear bug reports",
    ],
  },
  {
    title: "UI/UX Designer",
    skills: ["figma", "communication", "agile"],
    salary: [60000, 95000],
    blurb:
      "Research, prototype and design intuitive experiences, working closely with engineers and product.",
    reqs: [
      "Portfolio with shipped work",
      "Fluent in Figma",
      "Comfortable running user interviews",
    ],
  },
  {
    title: "Software Engineering Intern",
    skills: ["javascript", "git", "python"],
    salary: [20000, 32000],
    blurb:
      "A 12-week paid internship: you will join a team, ship real code to production and get a dedicated mentor.",
    reqs: [
      "Currently studying computer science or a related field",
      "Projects on GitHub or a portfolio",
      "Eagerness to learn",
    ],
  },
  {
    title: "Product Analyst Intern",
    skills: ["sql", "excel", "data analysis"],
    salary: [18000, 28000],
    blurb:
      "Support the product team with analysis, experiment readouts and dashboards during a summer internship.",
    reqs: ["Basic SQL", "Comfortable with spreadsheets", "Strong curiosity about data"],
  },
  {
    title: "Technical Support Engineer",
    skills: ["sql", "linux", "communication"],
    salary: [50000, 78000],
    blurb:
      "Help customers solve technical problems, reproduce issues and feed insights back to engineering.",
    reqs: [
      "Excellent written English",
      "Comfortable reading logs and queries",
      "Patience and empathy",
    ],
  },
  {
    title: "Cloud Engineer",
    skills: ["azure", "terraform", "linux", "ci/cd"],
    salary: [85000, 125000],
    blurb:
      "Design and operate cloud infrastructure with a focus on cost, security and reliability.",
    reqs: [
      "Hands-on cloud experience",
      "Scripting skills",
      "Understanding of networking basics",
    ],
  },
  {
    title: "Java Developer",
    skills: ["java", "spring boot", "sql", "git"],
    salary: [80000, 120000],
    blurb:
      "Build and maintain services in a modern Java and Spring Boot stack for a regulated industry.",
    reqs: [
      "Solid Java experience",
      "Familiarity with Spring Boot",
      "Unit and integration testing",
    ],
  },
  {
    title: "Python Developer",
    skills: ["python", "django", "postgres", "rest apis"],
    salary: [75000, 115000],
    blurb:
      "Develop and scale Django services, write clean maintainable code and improve our developer tooling.",
    reqs: ["Python and Django experience", "SQL knowledge", "Code review habits"],
  },
  {
    title: "Business Intelligence Developer",
    skills: ["power bi", "sql", "excel"],
    salary: [65000, 98000],
    blurb:
      "Build trusted reports and semantic models so teams across finance and operations can self-serve.",
    reqs: ["Power BI or similar", "Advanced SQL", "Stakeholder communication"],
  },
  {
    title: "Technical Project Manager",
    skills: ["project management", "agile", "communication", "leadership"],
    salary: [85000, 125000],
    blurb:
      "Coordinate engineering and product work, manage risks and keep delivery predictable.",
    reqs: [
      "Experience leading software projects",
      "Comfortable with agile practices",
      "Clear, calm communicator",
    ],
  },
];

const COMPANIES = [
  "Northwind Labs",
  "Brightwave Systems",
  "Kestrel Analytics",
  "Lumen Health",
  "Orbit Commerce",
  "Pinecrest Software",
  "Quanta Mobility",
  "Riverbend Finance",
  "Solstice Cloud",
  "Tidal Robotics",
  "Umbra Security",
  "Vantage Learning",
];
const LOCATIONS = [
  "Berlin, Germany",
  "London, UK",
  "Austin, USA",
  "Toronto, Canada",
  "Bengaluru, India",
  "Amsterdam, Netherlands",
  "Remote, EU",
  "Remote, Worldwide",
  "Sydney, Australia",
  "Dublin, Ireland",
];
const MODES: WorkMode[] = ["hybrid", "remote", "onsite", "hybrid", "remote"];
const CURRENCY_BY_LOCATION: Record<string, string> = {
  "London, UK": "GBP",
  "Bengaluru, India": "INR",
  "Sydney, Australia": "AUD",
  "Toronto, Canada": "CAD",
  "Berlin, Germany": "EUR",
  "Amsterdam, Netherlands": "EUR",
  "Dublin, Ireland": "EUR",
};

async function main() {
  if (process.env.NODE_ENV === "production")
    throw new Error("Refusing to seed in production");
  await connectDB();

  const total = ROLES.length * 2;
  const ops = Array.from({ length: total }, (_, i) => {
    const role = ROLES[i % ROLES.length];
    const company = COMPANIES[(i * 5 + 3) % COMPANIES.length];
    const location = LOCATIONS[(i * 3 + 1) % LOCATIONS.length];
    const currency = CURRENCY_BY_LOCATION[location] ?? "USD";
    const isIntern = /intern/i.test(role.title);
    const type: JobType = isIntern
      ? "internship"
      : i % 9 === 4
        ? "contract"
        : i % 11 === 7
          ? "part-time"
          : "full-time";
    const scale = currency === "INR" ? 60 : 1; // keeps INR figures realistic-looking
    const [lo, hi] = role.salary.map((n) => Math.round((n * scale) / 1000) * 1000);
    const doc = {
      source: "seed" as const,
      externalId: `seed-${String(i + 1).padStart(3, "0")}`,
      postedBy: null,
      title: role.title,
      company,
      location,
      workMode: location.startsWith("Remote")
        ? ("remote" as const)
        : MODES[i % MODES.length],
      type,
      description: `${company} is hiring a ${role.title}. ${role.blurb}\n\nYou will work with a friendly, cross-functional team, get regular feedback, and have room to grow. This is a sample listing used for demonstrating Vercaly.ai.`,
      requirements: role.reqs,
      skills: normalizeSkills(role.skills),
      salary: { min: lo, max: hi, currency },
      salaryUsdMax: approxUsd(hi, currency),
      applyUrl: null,
      status: "active" as const,
      postedAt: new Date(Date.now() - ((i * 37) % 28) * 86_400_000 - (i % 5) * 3_600_000),
    };
    return {
      updateOne: {
        filter: { source: "seed" as const, externalId: doc.externalId },
        update: { $set: doc },
        upsert: true,
      },
    };
  });

  const res = await Job.bulkWrite(ops);
  console.log(
    `Seeded jobs: ${res.upsertedCount} created, ${res.modifiedCount} updated (of ${total}).`,
  );
  console.log(
    `Total jobs in "${mongoose.connection.name}": ${await Job.countDocuments({})}`,
  );
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
