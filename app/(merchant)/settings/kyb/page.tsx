"use client";

import { useAuthStore } from "@/lib/store/authStore";
import { KybDocumentsPanel } from "@/components/kyc/KybDocumentsPanel";
import { SettingsBackLink } from "@/components/settings/SettingsBackLink";
import { PageHeader } from "@/components/shared";
import { Alert, AlertDescription } from "@/components/ui";

/**
 * `/settings/kyb` — the merchant's business verification page (issue #458).
 * Upload KYB documents, watch upload progress, and track review status
 * (uploaded → under review → verified / rejected). Verification unlocks
 * settlement rule configuration.
 */
export default function KybSettingsPage() {
  const user = useAuthStore((s) => s.user);
  const merchantId =
    user?.id ?? (user as { merchantId?: string } | null)?.merchantId ?? "";

  return (
    <div className="space-y-8 pb-8">
      <PageHeader
        breadcrumb={<SettingsBackLink />}
        eyebrow="Account"
        title="Business verification"
        description="Upload and track your KYB documents. Verification unlocks settlement rule configuration and higher limits."
      />

      {merchantId ? (
        <KybDocumentsPanel
          merchantId={merchantId}
          variant="settings"
          allowSimulatedReview
        />
      ) : (
        <Alert variant="info">
          <AlertDescription>Sign in to manage your verification documents.</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
