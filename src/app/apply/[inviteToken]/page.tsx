import { Suspense } from "react";
import { ApplyWizard } from "@/components/ApplyWizard";

async function InviteApplyContent({
  params,
}: {
  params: Promise<{ inviteToken: string }>;
}) {
  const { inviteToken } = await params;
  return <ApplyWizard inviteToken={inviteToken} />;
}

export default function ApplyInvitePage({
  params,
}: {
  params: Promise<{ inviteToken: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F7F8FA] p-8 text-center text-xs text-[#475569]">
          Loading KLPL Onboarding Portal...
        </div>
      }
    >
      <InviteApplyContent params={params} />
    </Suspense>
  );
}
