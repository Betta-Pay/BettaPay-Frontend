"use client";

import Link from "next/link";
import { ArrowRight, FileCheck2, Info } from "lucide-react";
import { KybDocumentsPanel } from "@/components/kyc/KybDocumentsPanel";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui";
import { ROUTES } from "@/lib/navigation/routes";
import { StepSectionHeader } from "./StepFormPrimitives";

type Props = { merchantId?: string };

/**
 * Onboarding verification step (issue #458). KYB documents are optional to
 * finish onboarding — a merchant can upload now or later from
 * Settings → Verification — but starting here means review runs in parallel
 * with the rest of setup.
 */
export function StepKyc({ merchantId }: Props) {
  return (
    <section className="space-y-6">
      <StepSectionHeader
        title="Business verification"
        description="Upload your KYB documents to verify your business. You can continue setup while our team reviews them, or add these later from Settings → Verification."
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <FileCheck2 className="h-4 w-4 shrink-0 text-foreground" aria-hidden="true" />
          <span>
            Accepted formats: <strong className="font-medium text-foreground">PDF, JPG, or PNG</strong> up to 10 MB per document.
          </span>
        </div>
        <span className="font-medium text-foreground">Optional during setup</span>
      </div>

      {merchantId ? (
        <div className="rounded-xl border border-border bg-card p-4 shadow-xs sm:p-5">
          <KybDocumentsPanel merchantId={merchantId} variant="onboarding" />
        </div>
      ) : (
        <Alert variant="info">
          <Info aria-hidden="true" />
          <AlertTitle>Sign in required for document upload</AlertTitle>
          <AlertDescription className="space-y-2">
            <p>
              Sign in to upload verification documents here, or finish your profile and upload them
              later from Settings → Verification.
            </p>
            <Link
              href={ROUTES.LOGIN}
              className="inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-4 hover:opacity-80"
            >
              Sign in to upload now
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </AlertDescription>
        </Alert>
      )}
    </section>
  );
}
