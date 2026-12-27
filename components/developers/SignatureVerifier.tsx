"use client";

import { useCallback, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Badge,
  Button,
  Input,
  Label,
} from "@/components/ui";
import { useNotify } from "@/lib/hooks/useNotify";
import {
  SIGNATURE_HEADER,
  SIGNATURE_PREFIX,
  TIMESTAMP_HEADER,
  signPayload,
  verifyWebhookSignature,
  type WebhookSignatureVerification,
} from "@/lib/webhooks/hmac";
import { AlertCircle, CheckCircle2, Play, ShieldCheck, ShieldX, Zap } from "lucide-react";
import { STATUS_TONE_BADGE } from "@/lib/status/palette";
import { cn } from "@/lib/utils";

const DEFAULT_SECRET = "whsec_test_secret123";

function currentTimestamp(): string {
  return String(Math.floor(Date.now() / 1000));
}

function samplePayload(): string {
  return JSON.stringify(
    {
      id: "evt_pay_123456",
      type: "payment.completed",
      createdAt: new Date().toISOString(),
      data: {
        paymentId: "pay_987654",
        amountUsdc: 25.0,
        currency: "USDC",
        status: "completed",
      },
    },
    null,
    2,
  );
}

function tamperPayload(payload: string): string {
  try {
    const parsed = JSON.parse(payload) as {
      data?: { amountUsdc?: number };
    };
    if (parsed.data && typeof parsed.data.amountUsdc === "number") {
      parsed.data.amountUsdc = 2500.0;
      return JSON.stringify(parsed, null, 2);
    }
  } catch {
    // Non-JSON payloads are valid HMAC inputs; fall back to a byte change.
  }
  return `${payload} `;
}

const CODE_PANE =
  "rounded-lg border border-code-border bg-code p-3 font-mono text-xs leading-relaxed text-code-foreground";

/** A signature with everything from the first differing character onwards marked. */
function SignatureValue({ value, mismatchIndex }: { value: string; mismatchIndex: number | null }) {
  // Indexes count hex characters, so skip the `sha256=` prefix.
  const split = mismatchIndex === null ? value.length : SIGNATURE_PREFIX.length + mismatchIndex;
  return (
    <code className={cn("block break-all", CODE_PANE)}>
      {value ? value.slice(0, split) : <span className="text-code-muted">(missing)</span>}
      {value.length > split && (
        <mark className="rounded-sm bg-status-down-bg text-status-down">{value.slice(split)}</mark>
      )}
    </code>
  );
}

/**
 * Client-side webhook signature demo. Everything — the HMAC computation,
 * comparison and sample generation — happens in the browser; the secret is
 * never sent to BettaPay.
 */
export function SignatureVerifier() {
  const notify = useNotify();
  const [secret, setSecret] = useState(DEFAULT_SECRET);
  const [timestamp, setTimestamp] = useState(currentTimestamp);
  const [payload, setPayload] = useState(samplePayload);
  const [signature, setSignature] = useState("");
  const [result, setResult] = useState<WebhookSignatureVerification | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  // A verdict only describes the inputs it was computed from, so editing any
  // of them discards it instead of leaving a stale pass or fail on screen.
  const edit = (setValue: (value: string) => void) => (event: { target: { value: string } }) => {
    setValue(event.target.value);
    setResult(null);
  };

  const verify = useCallback(
    async (input?: {
      secret?: string;
      timestamp?: string;
      payload?: string;
      signature?: string;
    }) => {
      setIsVerifying(true);
      try {
        const next = await verifyWebhookSignature({
          secret: input?.secret ?? secret,
          timestamp: input?.timestamp ?? timestamp,
          payload: input?.payload ?? payload,
          signature: input?.signature ?? signature,
        });
        setResult(next);
        if (next.valid) {
          notify.success("Signature verified");
        } else {
          notify.error(next.reason ?? "Signature verification failed");
        }
        return next;
      } catch (error: unknown) {
        const message =
          error instanceof Error
            ? error.message
            : "Unable to compute the signature in this browser";
        notify.error(message);
        setResult(null);
        return null;
      } finally {
        setIsVerifying(false);
      }
    },
    [notify, payload, secret, signature, timestamp],
  );

  const simulate = useCallback(
    async (tampered: boolean) => {
      const nextTimestamp = currentTimestamp();
      const signedPayload = samplePayload();
      // Sign the original body, then show the tampered body. This is what a
      // real attacker changing the payload in flight would look like.
      const nextPayload = tampered ? tamperPayload(signedPayload) : signedPayload;
      const nextSignature = `sha256=${await signPayload(
        DEFAULT_SECRET,
        nextTimestamp,
        signedPayload,
      )}`;

      setSecret(DEFAULT_SECRET);
      setTimestamp(nextTimestamp);
      setPayload(nextPayload);
      setSignature(nextSignature);

      const nextResult = await verifyWebhookSignature({
        secret: DEFAULT_SECRET,
        timestamp: nextTimestamp,
        payload: nextPayload,
        signature: nextSignature,
      });
      setResult(nextResult);
      notify[nextResult.valid ? "success" : "error"](
        nextResult.valid
          ? "Signed sample generated — signature matches"
          : "Tampered sample generated — signature mismatch",
      );
    },
    [notify],
  );

  // With no signature supplied there is nothing to compare, so mark nothing.
  const mismatchIndex = result?.providedSignature ? result.firstMismatchIndex : null;

  return (
    <Card className="border border-border bg-card shadow-sm">
      <CardHeader>
        <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-primary" /> Verify a webhook signature
        </CardTitle>
        <CardDescription>
          Paste a delivery&apos;s raw payload, timestamp and{" "}
          <code className="text-xs">{SIGNATURE_HEADER}</code> header to recompute the
          HMAC-SHA256 locally. The canonical signed string is{" "}
          <code className="text-xs">{"`${timestamp}.${rawBody}`"}</code>.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_180px]">
          <div className="space-y-2">
            <Label htmlFor="signature-secret">Signing secret</Label>
            <Input
              id="signature-secret"
              type="password"
              value={secret}
              onChange={edit(setSecret)}
              placeholder="whsec_..."
              autoComplete="off"
              spellCheck={false}
              className="font-mono"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="signature-timestamp">Timestamp</Label>
            <Input
              id="signature-timestamp"
              value={timestamp}
              onChange={edit(setTimestamp)}
              placeholder="1700000000"
              inputMode="numeric"
              className="font-mono"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="signature-payload">Raw payload</Label>
          <textarea
            id="signature-payload"
            value={payload}
            onChange={edit(setPayload)}
            rows={7}
            spellCheck={false}
            className={cn("w-full resize-y focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", CODE_PANE)}
          />
          <p className="text-xs text-muted-foreground">
            The payload is signed as raw bytes. Empty or malformed JSON is still a valid
            HMAC input — use exactly what your endpoint received.
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="signature-header">{SIGNATURE_HEADER} header</Label>
          <Input
            id="signature-header"
            value={signature}
            onChange={edit(setSignature)}
            placeholder="sha256=..."
            autoComplete="off"
            spellCheck={false}
            className="font-mono"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => void verify()}
            disabled={isVerifying}
          >
            {isVerifying ? (
              <>
                <Zap className="w-3.5 h-3.5 mr-2 animate-pulse" /> Verifying...
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 mr-2" /> Verify signature
              </>
            )}
          </Button>
          <Button
            variant="outline"
            onClick={() => void simulate(false)}
          >
            <Zap className="w-3.5 h-3.5 mr-2" /> Simulate signed webhook
          </Button>
          <Button
            variant="outline"
            onClick={() => void simulate(true)}
          >
            <ShieldX className="w-3.5 h-3.5 mr-2" /> Simulate tampered payload
          </Button>
        </div>

        {result && (
          <div
            role="status"
            aria-live="polite"
            className={cn(
              "space-y-4 rounded-xl border border-l-4 p-4",
              result.valid ? "border-status-ok-border" : "border-status-down-border",
            )}
          >
            <div className="flex flex-wrap items-center gap-3">
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-xl border",
                  STATUS_TONE_BADGE[result.valid ? "ok" : "down"],
                )}
              >
                {result.valid ? <ShieldCheck className="size-5" /> : <ShieldX className="size-5" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground">
                  {result.valid ? "Signature verified" : "Signature mismatch"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {result.valid
                    ? "The signature matches the timestamp and raw payload."
                    : result.reason}
                </p>
              </div>
              <Badge variant={result.valid ? "success" : "error"}>
                {result.valid ? <CheckCircle2 aria-hidden="true" /> : <AlertCircle aria-hidden="true" />}
                {result.valid ? "Verified" : "Invalid"}
              </Badge>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Canonical signed string
              </p>
              <pre className={cn("max-h-64 overflow-auto whitespace-pre-wrap break-all", CODE_PANE)}>
                {result.canonical}
              </pre>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Computed
                </p>
                <SignatureValue value={result.computedSignature} mismatchIndex={mismatchIndex} />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Provided
                </p>
                <SignatureValue value={result.providedSignature} mismatchIndex={mismatchIndex} />
              </div>
            </div>

            {!result.valid && mismatchIndex !== null && (
              <p className="text-xs text-muted-foreground">
                First differing character:{" "}
                <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">
                  {mismatchIndex}
                </code>{" "}
                (0-indexed, excluding the <code className="text-xs">sha256=</code> prefix).
              </p>
            )}

            {result.valid && (
              <p className="text-xs text-muted-foreground">
                Headers to expect:{" "}
                <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">
                  {TIMESTAMP_HEADER}: {timestamp}
                </code>{" "}
                and{" "}
                <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">
                  {SIGNATURE_HEADER}: {result.computedSignature}
                </code>
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
