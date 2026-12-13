/**
 * Skill normalization shared by job posting, resume analysis and (later) matching,
 * so "JS", "javascript" and "Javascript" are the same skill everywhere.
 */
const CANONICAL: Record<string, string[]> = {
  JavaScript: ["js", "javascript", "java script", "ecmascript", "es6"],
  TypeScript: ["ts", "typescript"],
  "Node.js": ["node", "nodejs", "node.js", "node js"],
  React: ["react", "reactjs", "react.js", "react js"],
  "Next.js": ["next", "nextjs", "next.js"],
  "Vue.js": ["vue", "vuejs", "vue.js"],
  Angular: ["angular", "angularjs"],
  PostgreSQL: ["postgres", "postgresql", "psql"],
  MongoDB: ["mongo", "mongodb", "mongo db"],
  MySQL: ["mysql"],
  SQL: ["sql"],
  Python: ["python", "python3"],
  Java: ["java"],
  Go: ["go", "golang"],
  "C++": ["c++", "cpp"],
  "C#": ["c#", "csharp", "c sharp"],
  ".NET": [".net", "dotnet", "dot net"],
  Rust: ["rust"],
  PHP: ["php"],
  Ruby: ["ruby"],
  "Ruby on Rails": ["rails", "ruby on rails", "ror"],
  Kubernetes: ["k8s", "kubernetes"],
  Docker: ["docker"],
  AWS: ["aws", "amazon web services"],
  Azure: ["azure", "microsoft azure"],
  GCP: ["gcp", "google cloud", "google cloud platform"],
  Git: ["git", "github", "gitlab"],
  "CI/CD": ["ci/cd", "cicd", "ci cd", "continuous integration"],
  GraphQL: ["graphql"],
  "REST APIs": ["rest", "rest api", "rest apis", "restful", "restful apis"],
  "Machine Learning": ["ml", "machine learning"],
  "Deep Learning": ["deep learning", "dl"],
  "Data Analysis": ["data analysis", "data analytics"],
  "Power BI": ["power bi", "powerbi"],
  Tableau: ["tableau"],
  Excel: ["excel", "ms excel", "microsoft excel"],
  "HTML/CSS": ["html", "css", "html/css", "html5", "css3"],
  "Tailwind CSS": ["tailwind", "tailwindcss", "tailwind css"],
  Figma: ["figma"],
  Linux: ["linux", "unix"],
  Redis: ["redis"],
  Kafka: ["kafka", "apache kafka"],
  Terraform: ["terraform"],
  "Spring Boot": ["spring", "spring boot", "springboot"],
  Django: ["django"],
  Flask: ["flask"],
  FastAPI: ["fastapi"],
  Swift: ["swift"],
  Kotlin: ["kotlin"],
  "React Native": ["react native", "react-native"],
  Flutter: ["flutter"],
  "Project Management": ["project management", "pm"],
  Agile: ["agile", "scrum"],
  Communication: ["communication", "communication skills"],
  Leadership: ["leadership"],
};

const ALIAS = new Map<string, string>();
for (const [canon, aliases] of Object.entries(CANONICAL)) {
  ALIAS.set(canon.toLowerCase(), canon);
  for (const a of aliases) ALIAS.set(a, canon);
}

/** Lowercase, whitespace-collapsed key used for comparing skills. */
export const skillKey = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

export function normalizeSkill(raw: string): string {
  const key = skillKey(raw);
  return ALIAS.get(key) ?? raw.trim().replace(/\s+/g, " ");
}

/** Canonicalize, drop empties and de-duplicate (order preserved). */
export function normalizeSkills(raw: readonly string[], max = 40): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const r of raw) {
    const s = normalizeSkill(r);
    const k = skillKey(s);
    if (s && !seen.has(k)) {
      seen.add(k);
      out.push(s);
    }
  }
  return out.slice(0, max);
}
