"use client";

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui";
import { KeyEnvironmentBadge, type KeyEnvironment } from "./KeyEnvironmentBadge";

interface RevokeKeyDialogProps {
  /** The key awaiting confirmation; `null` keeps the dialog closed. */
  apiKey: { name: string; environment: KeyEnvironment } | null;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Confirmation shown before an API key is revoked. */
export function RevokeKeyDialog({ apiKey, onCancel, onConfirm }: RevokeKeyDialogProps) {
  return (
    <Dialog open={apiKey !== null} onOpenChange={(open) => !open && onCancel()}>
      {apiKey && (
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Revoke {apiKey.name}?</DialogTitle>
            <DialogDescription>
              Integrations still using this key will stop working. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <KeyEnvironmentBadge environment={apiKey.environment} />
          <DialogFooter>
            <Button variant="ghost" onClick={onCancel}>
              Keep key
            </Button>
            <Button variant="destructive" onClick={onConfirm}>
              Revoke key
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}
