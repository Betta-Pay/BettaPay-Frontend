"use client";

/**
 * KybReviewPane
 *
 * Slide-in side panel that displays a merchant's KYB profile + documents
 * and lets an admin approve or reject the submission.
 *
 * - Fetches /api/admin/merchants/:id/kyb when a merchant is selected
 * - Posts decision to the same endpoint (POST)
 * - Calls onDecision() so the parent can update its list optimistically
 */

import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ErrorDisplay } from "@/components/shared";
import {
  CheckCircle,
  XCircle,
  FileText,
  Building2,
  Globe,
  Phone,
  Mail,
  Hash,
  Calendar,
  X,
  AlertCircle,
  ExternalLink,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { STATUS_TONE_BADGE, type StatusTone } from "@/lib/status/palette";

// ─── Types ────────────────────────────────────────────────────────────────────

interface KybDocument {
  id: string;
  type: string;
  label: string;
  url: string | null;
  uploadedAt: string;
  verified: boolean;
}

interface MerchantKybProfile {
  merchantId: string;
  businessName: string;
  businessType: string;
  country: string;
  industry: string;
  contactEmail: string;
  phoneNumber: string | null;
  registrationNumber: string | null;
  taxId: string | null;
  websiteUrl: string | null;
  kybStatus: "unverified" | "pending" | "approved" | "rejected";
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewedBy: string | null;
  rejectionReason: string | null;
  documents: KybDocument[];
}

interface KybReviewPaneProps {
  merchantId: string;
  onClose: () => void;
  onDecision: (merchantId: string, newStatus: "approved" | "rejected") => void;
}

// ─── Helper: status badge ─────────────────────────────────────────────────────

function KybStatusBadge({ status }: { status: MerchantKybProfile["kybStatus"] }) {
  const map: Record<MerchantKybProfile["kybStatus"], { label: string; tone: StatusTone }> = {
    pending: { label: "Pending review", tone: "warn" },
    unverified: { label: "Unverified", tone: "neutral" },
    approved: { label: "Approved", tone: "ok" },
    rejected: { label: "Rejected", tone: "down" },
  };

  const { label, tone } = map[status] ?? { label: status, tone: "neutral" as StatusTone };
  return (
    <Badge variant="outline" className={cn("text-xs font-semibold", STATUS_TONE_BADGE[tone])}>
      {label}
    </Badge>
  );
}

function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function capitalize(s: string) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function isImageUrl(url: string | null): boolean {
  if (!url) return false;
  return /\.(png|jpe?g|webp|gif|avif|svg)(\?|#|$)/i.test(url);
}

function isPdfUrl(url: string | null): boolean {
  if (!url) return false;
  return /\.pdf(\?|#|$)/i.test(url) || url.includes("application/pdf");
}

// ─── Skeleton loader ──────────────────────────────────────────────────────────

function PaneSkeleton() {
  return (
    <div className="space-y-4 p-6" aria-hidden="true">
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-4 w-32" />
      <div className="grid grid-cols-2 gap-3 mt-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="space-y-1.5">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-5 w-32" />
          </div>
        ))}
      </div>
      <Skeleton className="h-px w-full mt-4" />
      <div className="space-y-2 mt-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full rounded-lg" />
        ))}
      </div>
    </div>
  );
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="space-y-1 min-w-0">
      <p className="text-xs text-muted-foreground flex items-center gap-1.5">
        <span className="text-muted-foreground/80">{icon}</span>
        {label}
      </p>
      <div className="text-sm font-medium text-foreground break-words">{value ?? "—"}</div>
    </div>
  );
}

function DocumentPreview({
  doc,
}: {
  doc: KybDocument | null;
}) {
  const [zoom, setZoom] = useState(1);
  if (!doc) {
    return (
      <div className="flex h-full min-h-[220px] flex-col items-center justify-center rounded-lg border border-dashed bg-muted/20 p-6 text-center">
        <FileText className="mb-2 h-8 w-8 text-muted-foreground/60" aria-hidden="true" />
        <p className="text-sm font-medium text-foreground">No document selected</p>
        <p className="mt-1 text-xs text-muted-foreground">Choose a document from the list to preview it here.</p>
      </div>
    );
  }

  if (!doc.url) {
    return (
      <div className="flex h-full min-h-[220px] flex-col items-center justify-center rounded-lg border border-dashed bg-muted/20 p-6 text-center">
        <AlertCircle className="mb-2 h-8 w-8 text-muted-foreground/60" aria-hidden="true" />
        <p className="text-sm font-medium text-foreground">No file available</p>
        <p className="mt-1 text-xs text-muted-foreground">This document record does not include a preview URL.</p>
      </div>
    );
  }

  const image = isImageUrl(doc.url);
  const pdf = isPdfUrl(doc.url);

  return (
    <div className="flex h-full min-h-[220px] flex-col rounded-lg border bg-muted/10 overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b bg-background/80 px-3 py-2">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-foreground">{doc.label}</p>
          <p className="text-[11px] text-muted-foreground">Uploaded {fmtDate(doc.uploadedAt)}</p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {image && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                aria-label="Zoom out"
              >
                <ZoomOut className="size-4" />
              </Button>
              <span className="w-10 text-center text-[11px] tabular-nums text-muted-foreground">{Math.round(zoom * 100)}%</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8"
                onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                aria-label="Zoom in"
              >
                <ZoomIn className="size-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8"
                onClick={() => setZoom(1)}
                aria-label="Reset zoom"
              >
                <RotateCcw className="size-4" />
              </Button>
            </>
          )}
          <a
            href={doc.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Open document in new tab"
            title="Open in new tab"
          >
            <ExternalLink className="size-4" />
          </a>
        </div>
      </div>
      <div className="flex-1 overflow-auto bg-muted/20 p-3">
        {image ? (
          <div className="flex min-h-[180px] items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={doc.url}
              alt={`${doc.label} preview`}
              className="max-w-full rounded border bg-background object-contain shadow-sm transition-transform duration-150 origin-center"
              style={{ transform: `scale(${zoom})` }}
            />
          </div>
        ) : pdf ? (
          <iframe
            src={doc.url}
            title={`${doc.label} preview`}
            className="h-[320px] w-full rounded border bg-background"
          />
        ) : (
          <div className="flex min-h-[180px] flex-col items-center justify-center gap-3 text-center">
            <FileText className="h-10 w-10 text-muted-foreground/60" aria-hidden="true" />
            <div>
              <p className="text-sm font-medium text-foreground">Preview not available</p>
              <p className="mt-1 text-xs text-muted-foreground">This file type can’t be previewed inline.</p>
            </div>
            <a
              href={doc.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-muted"
            >
              <ExternalLink className="size-3.5" aria-hidden="true" />
              Open document
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function KybReviewPane({ merchantId, onClose, onDecision }: KybReviewPaneProps) {
  const queryClient = useQueryClient();
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean;
    decision: "approved" | "rejected" | null;
    note: string;
  }>({ open: false, decision: null, note: "" });
  const [noteTouched, setNoteTouched] = useState(false);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [checklist, setChecklist] = useState({
    identity: false,
    registration: false,
    address: false,
    nameMatch: false,
  });

  const {
    data: kybData,
    isLoading,
    error: fetchError,
    refetch,
  } = useQuery<MerchantKybProfile>({
    queryKey: ["admin", "kyb", merchantId],
    queryFn: async () => {
      const res = await axios.get<{ data: MerchantKybProfile }>(`/api/admin/merchants/${merchantId}/kyb`, {
        withCredentials: true,
      });
      return res.data.data;
    },
    staleTime: 0,
  });

  const mutation = useMutation({
    mutationFn: async ({ decision, note }: { decision: "approved" | "rejected"; note: string }) => {
      const res = await axios.post<{ data: { merchantId: string; kybStatus: string } }>(
        `/api/admin/merchants/${merchantId}/kyb`,
        { decision, note: note.trim() || null },
        { withCredentials: true },
      );
      return res.data.data;
    },
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "kyb", merchantId] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "kyb-list"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "audit"] });
      onDecision(merchantId, result.kybStatus as "approved" | "rejected");
      setConfirmDialog({ open: false, decision: null, note: "" });
      setNoteTouched(false);
    },
  });

  const profile = kybData;
  const alreadyReviewed = profile?.kybStatus === "approved" || profile?.kybStatus === "rejected";

  const selectedDoc = useMemo(() => {
    if (!profile?.documents?.length) return null;
    return profile.documents.find((d) => d.id === selectedDocId) ?? profile.documents[0];
  }, [profile, selectedDocId]);

  const openConfirm = (decision: "approved" | "rejected") => {
    setNoteTouched(false);
    setConfirmDialog({ open: true, decision, note: "" });
  };

  const rejectionReason = confirmDialog.note.trim();
  const rejectionReasonError =
    confirmDialog.decision === "rejected" && noteTouched && rejectionReason.length < 10
      ? "Provide a rejection reason (at least 10 characters)."
      : null;

  const submitDecision = () => {
    if (!confirmDialog.decision) return;
    if (confirmDialog.decision === "rejected") {
      setNoteTouched(true);
      if (rejectionReason.length < 10) return;
    }
    mutation.mutate({ decision: confirmDialog.decision, note: confirmDialog.note });
  };

  const checklistItems = [
    { key: "identity" as const, label: "Identity document is clear and valid" },
    { key: "registration" as const, label: "Business registration details match" },
    { key: "address" as const, label: "Address / contact details are consistent" },
    { key: "nameMatch" as const, label: "Merchant name matches submitted records" },
  ];
  const checkedCount = Object.values(checklist).filter(Boolean).length;

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex items-start justify-between gap-3 px-5 py-4 border-b shrink-0 bg-background">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg font-semibold leading-tight truncate">
              {isLoading ? <Skeleton className="h-5 w-40" /> : profile?.businessName ?? "KYB Review"}
            </h2>
            {profile && <KybStatusBadge status={profile.kybStatus} />}
          </div>
          <p className="text-xs text-muted-foreground mt-1 break-all">Merchant ID: {merchantId}</p>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-md hover:bg-muted transition-colors shrink-0"
          aria-label="Close review pane"
        >
          <X className="w-4 h-4 text-muted-foreground" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
        {isLoading ? (
          <PaneSkeleton />
        ) : fetchError ? (
          <div className="p-6">
            <ErrorDisplay message="Failed to load KYB profile." onRetry={() => void refetch()} />
          </div>
        ) : !profile ? null : (
          <div className="p-5 space-y-5">
            <div className="flex items-center gap-3 flex-wrap text-xs text-muted-foreground">
              {profile.submittedAt && (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                  Submitted {fmtDate(profile.submittedAt)}
                </span>
              )}
              {profile.country && (
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                  {profile.country}
                </span>
              )}
            </div>

            {profile.kybStatus === "rejected" && profile.rejectionReason && (
              <div className="rounded-lg border border-status-down-border bg-status-down-bg p-3 flex gap-2">
                <AlertCircle className="w-4 h-4 text-status-down shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-status-down">Rejection reason</p>
                  <p className="text-sm text-status-down/90 mt-0.5 break-words">{profile.rejectionReason}</p>
                </div>
              </div>
            )}

            <Card className="shadow-none">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-primary" aria-hidden="true" />
                  Business details
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4 text-sm">
                <InfoRow icon={<Building2 className="w-3.5 h-3.5" />} label="Business name" value={profile.businessName} />
                <InfoRow icon={<Hash className="w-3.5 h-3.5" />} label="Business type" value={capitalize(profile.businessType.replace(/_/g, " "))} />
                <InfoRow icon={<Globe className="w-3.5 h-3.5" />} label="Country" value={profile.country} />
                <InfoRow icon={<Building2 className="w-3.5 h-3.5" />} label="Industry" value={profile.industry} />
                <InfoRow icon={<Mail className="w-3.5 h-3.5" />} label="Contact email" value={profile.contactEmail} />
                <InfoRow icon={<Phone className="w-3.5 h-3.5" />} label="Phone number" value={profile.phoneNumber || "—"} />
                <InfoRow icon={<Hash className="w-3.5 h-3.5" />} label="Registration no." value={profile.registrationNumber || "—"} />
                <InfoRow icon={<Hash className="w-3.5 h-3.5" />} label="Tax ID" value={profile.taxId || "—"} />
                {profile.websiteUrl && (
                  <InfoRow
                    icon={<Globe className="w-3.5 h-3.5" />}
                    label="Website"
                    value={
                      <a href={profile.websiteUrl} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2 hover:no-underline break-all">
                        {profile.websiteUrl}
                      </a>
                    }
                  />
                )}
              </CardContent>
            </Card>

            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <Card className="shadow-none min-w-0">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <FileText className="w-4 h-4 text-primary" aria-hidden="true" />
                    Documents ({profile.documents.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {profile.documents.length === 0 ? (
                    <p className="text-sm text-muted-foreground rounded-lg border border-dashed p-4">No documents uploaded yet.</p>
                  ) : (
                    profile.documents.map((doc) => {
                      const active = (selectedDoc?.id ?? profile.documents[0]?.id) === doc.id;
                      return (
                        <button
                          key={doc.id}
                          type="button"
                          onClick={() => setSelectedDocId(doc.id)}
                          className={cn(
                            "w-full text-left flex items-center justify-between rounded-lg border px-3 py-2.5 transition-colors",
                            active ? "border-primary/40 bg-primary/5" : "bg-muted/20 hover:bg-muted/40",
                          )}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <FileText className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden="true" />
                            <div className="min-w-0">
                              <p className="text-sm font-medium truncate text-foreground">{doc.label}</p>
                              <p className="text-xs text-muted-foreground">Uploaded {fmtDate(doc.uploadedAt)}</p>
                            </div>
                          </div>
                          <span className={cn("ml-3 shrink-0 text-[11px] font-medium", doc.url ? "text-primary" : "text-muted-foreground")}>
                            {doc.url ? "Preview" : "No file"}
                          </span>
                        </button>
                      );
                    })
                  )}
                </CardContent>
              </Card>

              <Card className="shadow-none min-w-0">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold">Document preview</CardTitle>
                </CardHeader>
                <CardContent>
                  <DocumentPreview doc={selectedDoc} />
                </CardContent>
              </Card>
            </div>

            <Card className="shadow-none">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-3">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-primary" aria-hidden="true" />
                    Verification checklist
                  </CardTitle>
                  <span className="text-xs text-muted-foreground tabular-nums">{checkedCount}/{checklistItems.length} checked</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                {checklistItems.map((item) => (
                  <label key={item.key} className="flex items-start gap-3 rounded-lg border bg-muted/10 px-3 py-2.5 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      className="mt-0.5 size-4 rounded border-input accent-primary"
                      checked={checklist[item.key]}
                      onChange={(e) => setChecklist((prev) => ({ ...prev, [item.key]: e.target.checked }))}
                      disabled={alreadyReviewed}
                    />
                    <span className="text-foreground leading-snug">{item.label}</span>
                  </label>
                ))}
                <p className="text-xs text-muted-foreground pt-1">Checklist is for reviewer guidance and is not submitted.</p>
              </CardContent>
            </Card>

            {profile.reviewedAt && (
              <div className="text-xs text-muted-foreground space-y-1 border rounded-lg p-3 bg-muted/10">
                <p><span className="font-medium text-foreground/80">Reviewed at:</span> {fmtDate(profile.reviewedAt)}</p>
                <p><span className="font-medium text-foreground/80">Reviewed by:</span> {profile.reviewedBy ?? "—"}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {profile && !isLoading && !alreadyReviewed && (
        <div className="shrink-0 border-t px-5 py-4 flex flex-col sm:flex-row gap-3 bg-background">
          <Button
            variant="outline"
            className="flex-1 border-status-down-border text-status-down hover:bg-status-down-bg"
            onClick={() => openConfirm("rejected")}
            disabled={mutation.isPending}
          >
            <XCircle className="w-4 h-4 mr-1.5" aria-hidden="true" />
            Reject
          </Button>
          <Button
            className="flex-1"
            onClick={() => openConfirm("approved")}
            disabled={mutation.isPending}
          >
            <CheckCircle className="w-4 h-4 mr-1.5" aria-hidden="true" />
            Approve
          </Button>
        </div>
      )}

      {profile && !isLoading && alreadyReviewed && (
        <div className="shrink-0 border-t px-6 py-3 bg-muted/10">
          <p className="text-xs text-muted-foreground text-center">
            This merchant has already been <span className="font-medium text-foreground">{profile.kybStatus}</span>.
          </p>
        </div>
      )}

      {mutation.error && (
        <div className="shrink-0 px-5 pb-3">
          <ErrorDisplay message="Failed to submit decision. Please try again." />
        </div>
      )}

      <Dialog
        open={confirmDialog.open}
        onOpenChange={(open) => {
          if (!open && !mutation.isPending) {
            setConfirmDialog({ open: false, decision: null, note: "" });
            setNoteTouched(false);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {confirmDialog.decision === "approved" ? "Approve KYB submission" : "Reject KYB submission"}
            </DialogTitle>
            <DialogDescription>
              {confirmDialog.decision === "approved"
                ? "This will mark the merchant as KYB-approved and write an audit log entry."
                : "This will reject the merchant's KYB submission. A clear reason is required."}
            </DialogDescription>
          </DialogHeader>

          {confirmDialog.decision === "rejected" && (
            <div className="mt-1 space-y-1.5">
              <label htmlFor="rejection-note" className="block text-sm font-medium">
                Rejection reason <span className="text-destructive">*</span>
              </label>
              <textarea
                id="rejection-note"
                rows={4}
                className={cn(
                  "w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y min-h-[96px]",
                  rejectionReasonError && "border-destructive focus-visible:ring-destructive/30",
                )}
                placeholder="Explain what is missing, invalid, or unclear so the merchant can fix it."
                value={confirmDialog.note}
                onChange={(e) => setConfirmDialog((prev) => ({ ...prev, note: e.target.value }))}
                onBlur={() => setNoteTouched(true)}
                aria-invalid={!!rejectionReasonError}
                aria-describedby={rejectionReasonError ? "rejection-note-error" : undefined}
              />
              <div className="flex items-start justify-between gap-3">
                {rejectionReasonError ? (
                  <p id="rejection-note-error" role="alert" className="text-xs text-destructive">
                    {rejectionReasonError}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">Minimum 10 characters.</p>
                )}
                <span className="text-[11px] tabular-nums text-muted-foreground">{rejectionReason.length}</span>
              </div>
            </div>
          )}

          {confirmDialog.decision === "approved" && (
            <div className="mt-1 space-y-1.5">
              <label htmlFor="approval-note" className="block text-sm font-medium">
                Note <span className="text-muted-foreground font-normal">(optional)</span>
              </label>
              <textarea
                id="approval-note"
                rows={3}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y min-h-[80px]"
                placeholder="Optional internal note for the audit log"
                value={confirmDialog.note}
                onChange={(e) => setConfirmDialog((prev) => ({ ...prev, note: e.target.value }))}
              />
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => {
                setConfirmDialog({ open: false, decision: null, note: "" });
                setNoteTouched(false);
              }}
              disabled={mutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant={confirmDialog.decision === "rejected" ? "destructive" : "default"}
              onClick={submitDecision}
              disabled={mutation.isPending}
            >
              {mutation.isPending ? "Saving…" : confirmDialog.decision === "approved" ? "Approve" : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
