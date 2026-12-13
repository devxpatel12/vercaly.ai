import type { Metadata } from "next";
import { PageTopbar } from "@/components/layout/page-topbar";
import { Panel } from "@/components/shared/panel";
import { Separator } from "@/components/ui/separator";
import { ProfileForm } from "@/components/features/profile/profile-form";
import { DeleteAccount } from "@/components/features/profile/delete-account";
import { requirePageUser } from "@/server/lib/auth";
import { toUserDto } from "@/server/services/user-service";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { user } = await requirePageUser();
  const dto = toUserDto(user);
  return (
    <>
      <PageTopbar title="Settings" subtitle={`Signed in as ${dto.email || dto.name}`} />
      <Panel className="space-y-6">
        <ProfileForm user={dto} mode="settings" />
        <Separator />
        <section className="space-y-2">
          <h2 className="text-base font-medium">Danger zone</h2>
          <p className="text-sm text-muted-foreground">
            Permanently delete your account and all associated data.
          </p>
          <DeleteAccount />
        </section>
      </Panel>
    </>
  );
}
