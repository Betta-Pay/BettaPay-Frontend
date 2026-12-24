'use client';

/**
 * Visual Document Upload Zone:
 * One KYB document slot with drag-and-drop file upload, client-side validation,
 * thumbnail preview, and real-time verification status badges.
 */

import { useState, useCallback } from 'react';
import Image from 'next/image';
import { Alert, AlertDescription, AlertTitle, Badge, Button, Progress } from '@/components/ui';
import { cn } from '@/lib/utils';
import { useKybDocumentUpload } from '@/lib/kyc/useKybDocumentUpload';
import { fileInputAccept, formatBytes } from '@/lib/kyc/validation';
import type { KybDocTypeMeta, KybDocument } from '@/lib/kyc/types';
import { KybDocStatusBadge } from './KybStatusBadge';
import { AlertTriangle, CloudUpload, FileText, RotateCcw, Upload } from 'lucide-react';

interface Props {
  merchantId: string;
  meta: KybDocTypeMeta;
  document: KybDocument | null;
  disabled?: boolean;
  /** Demo affordance: send the next upload for a forced reviewer rejection. */
  simulateReject?: boolean;
}

export function KybDocumentRow({
  merchantId,
  meta,
  document,
  disabled,
  simulateReject,
}: Props) {
  const {
    inputRef,
    pick,
    onFileChange,
    uploadFile,
    rejection,
    previewUrl,
    previewName,
    isUploading,
    progress,
    error,
  } = useKybDocumentUpload({ merchantId, type: meta.type, simulateReject });

  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled && !isUploading) {
      setIsDragging(true);
    }
  }, [disabled, isUploading]);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      if (disabled || isUploading) return;

      const file = e.dataTransfer.files?.[0];
      if (file) {
        await uploadFile(file);
      }
    },
    [disabled, isUploading, uploadFile]
  );

  const showRejectionBanner = document?.status === 'rejected';
  const isBusy = isUploading || Boolean(disabled);
  const hasFile = Boolean(document || previewName);
  const uploadError = rejection?.message ?? error;

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        'rounded-xl border p-4 transition-colors duration-200 motion-reduce:transition-none',
        isDragging ? 'border-primary ring-2 ring-ring' : 'border-border bg-card'
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept={fileInputAccept()}
        className="hidden"
        onChange={onFileChange}
        data-testid={`kyb-file-input-${meta.type}`}
      />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-foreground">{meta.label}</p>
            <Badge variant={meta.required ? 'info' : 'neutral'}>
              {meta.required ? 'Required' : 'Optional'}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{meta.hint}</p>
        </div>
        {document && <KybDocStatusBadge status={document.status} />}
      </div>

      {hasFile ? (
        /* Current file, thumbnail and replace action */
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted p-3">
          {previewUrl ? (
            <Image
              src={previewUrl}
              alt={`Preview of ${meta.label}`}
              width={48}
              height={48}
              className="size-12 shrink-0 rounded-lg border border-border object-cover"
              unoptimized
            />
          ) : (
            <span className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground">
              <FileText className="size-6" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">
              {document?.fileName ?? previewName}
            </p>
            {document && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                {formatBytes(document.sizeBytes)} · Uploaded{' '}
                {new Date(document.uploadedAt).toLocaleDateString()}
              </p>
            )}
          </div>
          <Button
            type="button"
            variant={showRejectionBanner || !document ? 'default' : 'outline'}
            size="sm"
            disabled={isBusy}
            onClick={pick}
            aria-label={`${document ? 'Replace file' : 'Upload'}: ${meta.label}`}
          >
            {document ? <RotateCcw aria-hidden="true" /> : <Upload aria-hidden="true" />}
            {document ? 'Replace file' : 'Upload'}
          </Button>
        </div>
      ) : (
        /* Dropzone. Clicking anywhere opens the picker; the button is the
           keyboard and screen reader control. */
        <div
          onClick={isBusy ? undefined : pick}
          className={cn(
            'mt-3 flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-5 text-center transition-colors motion-reduce:transition-none',
            isDragging ? 'border-primary bg-[color-mix(in_srgb,var(--primary)_10%,transparent)]' : 'border-input',
            isBusy ? 'opacity-60' : 'cursor-pointer hover:bg-muted'
          )}
        >
          <CloudUpload className="size-6 text-muted-foreground" aria-hidden="true" />
          <p className="text-xs text-muted-foreground">
            {isDragging ? 'Drop the file here' : 'Drag and drop a PDF, JPG or PNG, or'}
          </p>
          <Button
            type="button"
            size="sm"
            disabled={isBusy}
            aria-label={`Upload: ${meta.label}`}
            onClick={(e) => {
              e.stopPropagation();
              pick();
            }}
          >
            <Upload aria-hidden="true" />
            Upload
          </Button>
        </div>
      )}

      {isUploading && (
        <div className="mt-3 space-y-1.5">
          <Progress value={progress} label={`Uploading ${meta.label}`} />
          <p className="text-xs tabular-nums text-muted-foreground">Uploading… {progress}%</p>
        </div>
      )}

      {/* Client-side validation error, else server error */}
      {uploadError && (
        <p role="alert" className="mt-3 flex items-center gap-1.5 text-xs text-destructive">
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
          <span>{uploadError}</span>
        </p>
      )}

      {/* Rejection reason from reviewer */}
      {showRejectionBanner && (
        <Alert variant="destructive" className="mt-3">
          <AlertTriangle aria-hidden="true" />
          <AlertTitle>Document rejected</AlertTitle>
          <AlertDescription>
            {document?.rejectionReason ??
              'This document was not accepted. Please upload a replacement.'}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
