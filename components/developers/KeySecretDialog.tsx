"use client";

import { useState } from "react";
import { Check, Copy, Eye, EyeOff, Key, ShieldAlert } from "lucide-react";
import {
  Alert,
  AlertDescription,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui";
import { KeyEnvironmentBadge, type KeyEnvironment } from "./KeyEnvironmentBadge";

interface KeySecretDialogProps {
  secret: string;
  environment: KeyEnvironment;
  copied: boolean;
  onCopy: () => void;
  onClose: () => void;
}

/**
 * One-time display of a new key's secret. The secret starts masked so it is
 * not exposed on a shared screen, and clicking outside does not dismiss the
 * dialog because the secret cannot be shown again.
 */
export function KeySecretDialog({
  secret,
  environment,
  copied,
  onCopy,
  onClose,
}: KeySecretDialogProps) {
  const [revealed, setRevealed] = useState(false);

  return (
    <Dialog open disablePointerDismissal onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Key className="size-5 text-primary" aria-hidden="true" /> Save Your API Key
          </DialogTitle>
          <DialogDescription>
            Store it in a secrets manager, never in client-side code.
          </DialogDescription>
        </DialogHeader>

        <Alert variant="warning">
          <ShieldAlert aria-hidden="true" />
          <AlertDescription>
            Please copy your full API key now. It will not be shown again after you
            close this dialog.
          </AlertDescription>
        </Alert>

        <div className="space-y-3 rounded-xl border border-border bg-muted p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Full API key</span>
            <KeyEnvironmentBadge environment={environment} />
          </div>
          <code className="block break-all font-mono text-xs text-foreground">
            {revealed ? secret : `${"•".repeat(24)}${secret.slice(-4)}`}
          </code>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              aria-pressed={revealed}
              onClick={() => setRevealed((value) => !value)}
            >
              {revealed ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              {revealed ? "Hide" : "Reveal"}
            </Button>
            <Button size="sm" variant="outline" onClick={onCopy}>
              {copied ? (
                <Check className="text-status-ok" aria-hidden="true" />
              ) : (
                <Copy aria-hidden="true" />
              )}
              {copied ? "Copied" : "Copy Key"}
            </Button>
          </div>
        </div>

        <DialogFooter>
          <Button className="w-full" onClick={onClose}>
            Done / I&apos;ve Saved My Key
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
