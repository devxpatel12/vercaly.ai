import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageTopbar } from "@/components/layout/page-topbar";
import { Panel } from "@/components/shared/panel";
import { ProfileForm } from "@/components/features/profile/profile-form";
import { requirePageUser } from "@/server/lib/auth";
import { toUserDto } from "@/server/services/user-service";

export const metadata: Metadata = { title: "Welcome" };

export default async function OnboardingPage() {
  const { user } = await requirePageUser();
  if (user.onboardingCompleted) redirect("/dashboard");
  const dto = toUserDto(user);
  return (
    <>
      <PageTopbar
        title="Tell us about yourself"
        subtitle="This helps us tailor resume feedback and job matches. You can change it later."
      />
      <Panel>
        <ProfileForm user={dto} mode="onboarding" />
      </Panel>
    </>
  );
}
