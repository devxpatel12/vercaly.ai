import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// Pages that require a signed-in user. API routes authenticate themselves
// (requireUser) so they return JSON 401s instead of redirects.
const isProtectedPage = createRouteMatcher([
  "/dashboard(.*)",
  "/onboarding(.*)",
  "/settings(.*)",
  "/resumes(.*)",
  "/jobs(.*)",
  "/matches(.*)",
  "/skill-gaps(.*)",
  "/upgrade(.*)",
  "/analysis(.*)",
]);

export default clerkMiddleware(async (auth, req) => {
  if (isProtectedPage(req)) await auth.protect();
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
