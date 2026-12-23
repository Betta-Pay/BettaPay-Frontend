"use client";

import { useState, useCallback, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui";
import { Button } from "@/components/ui";
import { Input } from "@/components/ui";
import { Label } from "@/components/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { Badge } from "@/components/ui";
import { useNotify } from "@/lib/hooks/useNotify";
import { signPayload } from "@/lib/webhooks/hmac";
import {
  Zap,
  Send,
  RefreshCcw,
  CheckCircle2,
  AlertCircle,
  Copy,
  Clock,
  RotateCcw,
} from "lucide-react";
import { cn } from "@/lib/utils";

const EVENT_TYPES = [
  { value: "payment.completed", label: "payment.completed" },
  { value: "settlement.completed", label: "settlement.completed" },
  { value: "dispute.created", label: "dispute.created" },
] as const;

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

const SAMPLE_PAYLOADS: Record<string, JsonValue> = {
  "payment.completed": {
    id: "evt_pay_123456",
    type: "payment.completed",
    data: {
      payment_id: "pay_987654",
      amount: 5000,
      currency: "USDC",
      status: "completed",
      customer: { email: "customer@example.com" },
    },
    created_at: new Date().toISOString(),
  },
  "settlement.completed": {
    id: "evt_set_234567",
    type: "settlement.completed",
    data: {
      settlement_id: "set_112233",
      amount: 4900,
      currency: "USDC",
      fee: 100,
      status: "processed",
    },
    created_at: new Date().toISOString(),
  },
  "dispute.created": {
    id: "evt_disp_345678",
    type: "dispute.created",
    data: {
      dispute_id: "disp_998877",
      payment_id: "pay_987654",
      amount: 5000,
      currency: "USDC",
      reason: "fraudulent",
      status: "pending_review",
    },
    created_at: new Date().toISOString(),
  },
};

const samplePayloadText = (eventType: string) => JSON.stringify(SAMPLE_PAYLOADS[eventType], null, 2);

const CODE_PANE =
  "rounded-lg border border-code-border bg-code p-3 font-mono text-xs leading-relaxed text-code-foreground";

const isSuccessStatus = (status: number) => status >= 200 && status < 300;

type ParsedPayload = { value: JsonValue; error: null } | { value: null; error: string };

function parsePayload(text: string): ParsedPayload {
  try {
    return { value: JSON.parse(text) as JsonValue, error: null };
  } catch (error: unknown) {
    return { value: null, error: error instanceof Error ? error.message : "Invalid JSON" };
  }
}

/** Text bodies are shown as received; JSON bodies are indented. */
const formatBody = (body: JsonValue) => (typeof body === "string" ? body : JSON.stringify(body, null, 2));

interface DeliveryLogEntry {
  id: string;
  timestamp: Date;
  eventType: string;
  targetUrl: string;
  status: "success" | "failed";
  statusCode: number;
  resultType?: string;
}

interface WebhookTesterProps {
  initialEndpointUrl?: string;
  initialWebhookSecret?: string;
}

export function WebhookTester({
  initialEndpointUrl = "https://your-app.com/webhooks/bettapay",
  initialWebhookSecret = "whsec_test_secret123",
}: WebhookTesterProps = {}) {
  const [endpointUrl, setEndpointUrl] = useState(initialEndpointUrl);
  const [webhookSecret, setWebhookSecret] = useState(initialWebhookSecret);
  const [selectedEvent, setSelectedEvent] = useState<string>("payment.completed");
  const [payloadText, setPayloadText] = useState(() => samplePayloadText("payment.completed"));
  const parsedPayload = useMemo(() => parsePayload(payloadText), [payloadText]);
  const [isSending, setIsSending] = useState(false);
  const [response, setResponse] = useState<{
    status: number;
    statusText: string;
    headers: Record<string, string>;
    body: JsonValue;
  } | null>(null);
  const [deliveryLog, setDeliveryLog] = useState<DeliveryLogEntry[]>([]);

  const notify = useNotify();

  const handleSend = useCallback(async () => {
    if (!endpointUrl.trim()) {
      notify.error("Please enter a valid webhook endpoint URL");
      return;
    }

    try {
      const endpoint = new URL(endpointUrl);
      if (endpoint.protocol !== "https:" && endpoint.hostname !== "localhost" && endpoint.hostname !== "127.0.0.1") {
        throw new Error("Webhook endpoints must use HTTPS");
      }
    } catch {
      notify.error("Enter a valid HTTPS webhook endpoint URL");
      return;
    }

    if (parsedPayload.error !== null) {
      notify.error("The payload is not valid JSON");
      return;
    }

    setIsSending(true);
    setResponse(null);

    const payload = parsedPayload.value;
    const bodyString = JSON.stringify(payload);
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const eventId = (payload as { id?: string } | null)?.id || `evt_${Date.now()}`;

    try {
      const signature = `sha256=${await signPayload(webhookSecret, timestamp, bodyString)}`;

      const res = await fetch(endpointUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-BettaPay-Signature": signature,
          "X-BettaPay-Timestamp": timestamp,
          "X-BettaPay-Event-Id": eventId,
        },
        body: bodyString,
      });

      const responseStatusCode = res.status;
      const responseHeaders: Record<string, string> = {};

      if (res.headers && typeof res.headers.forEach === "function") {
        res.headers.forEach((value, key) => {
          responseHeaders[key] = value;
        });
      }

      let responseBody: JsonValue;
      const contentType = res.headers?.get("content-type") || "";
      const responseText = await res.text();

      if (contentType.includes("application/json")) {
        try {
          responseBody = JSON.parse(responseText);
        } catch {
          responseBody = responseText;
        }
      } else {
        responseBody = responseText;
      }

      setResponse({
        status: responseStatusCode,
        statusText: res.statusText || (isSuccessStatus(responseStatusCode) ? 'OK' : 'Error'),
        headers: responseHeaders,
        body: responseBody,
      });

      const isSuccess = isSuccessStatus(responseStatusCode);
      setDeliveryLog((prev) => [
        {
          id: `del_${Date.now()}`,
          timestamp: new Date(),
          eventType: selectedEvent,
          targetUrl: endpointUrl,
          status: isSuccess ? "success" : "failed",
          statusCode: responseStatusCode,
        },
        ...prev,
      ]);

      if (isSuccess) {
        notify.success(`Test webhook sent successfully (${responseStatusCode})`);
      } else {
        notify.error(`Webhook endpoint returned status ${responseStatusCode}`);
      }
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : "Failed to deliver webhook";
      setResponse({
        status: 0,
        statusText: 'Network Error',
        headers: {},
        body: {
          error: errorMsg,
          message: "Could not connect to webhook endpoint. Check URL accessibility or CORS policy.",
        },
      });
      setDeliveryLog((prev) => [
        {
          id: `del_${Date.now()}`,
          timestamp: new Date(),
          eventType: selectedEvent,
          targetUrl: endpointUrl,
          status: "failed",
          statusCode: 0,
        },
        ...prev,
      ]);
      notify.error(`Webhook request failed: ${errorMsg}`);
    } finally {
      setIsSending(false);
    }
  }, [endpointUrl, webhookSecret, selectedEvent, parsedPayload, notify]);

  const handleCopyPayload = useCallback(() => {
    navigator.clipboard.writeText(payloadText);
    notify.success("Payload copied to clipboard");
  }, [payloadText, notify]);

  const handleEventChange = useCallback((eventType: string) => {
    setSelectedEvent(eventType);
    setPayloadText(samplePayloadText(eventType));
  }, []);

  return (
    <div className="space-y-6">
      {/* Test Event Sender */}
      <Card className="border border-border bg-card shadow-sm">
        <CardHeader>
          <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
            <Send className="w-4 h-4 text-primary" /> Send Test Event
          </CardTitle>
          <CardDescription>
            Simulate a webhook event to verify your endpoint handles it correctly.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="webhook-endpoint">Webhook Endpoint URL</Label>
              <Input
                id="webhook-endpoint"
                value={endpointUrl}
                onChange={(e) => setEndpointUrl(e.target.value)}
                placeholder="https://your-app.com/webhooks/bettapay"
                className="font-mono"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="webhook-secret">Webhook Secret</Label>
              <Input
                id="webhook-secret"
                type="password"
                value={webhookSecret}
                onChange={(e) => setWebhookSecret(e.target.value)}
                placeholder="whsec_..."
                className="font-mono"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 items-end">
            <div className="flex-1 space-y-2">
              <Label htmlFor="webhook-event">Event Type</Label>
              <Select value={selectedEvent} onValueChange={(v) => v && handleEventChange(v)}>
                <SelectTrigger id="webhook-event" className="w-full">
                  <SelectValue placeholder="Select event type" />
                </SelectTrigger>
                <SelectContent>
                  {EVENT_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={handleSend}
              disabled={isSending || parsedPayload.error !== null}
              className="w-full sm:w-auto"
            >
              {isSending ? (
                <><RefreshCcw className="w-3.5 h-3.5 mr-2 animate-spin" /> Sending...</>
              ) : (
                <><Zap className="w-3.5 h-3.5 mr-2" /> Send Test Event</>
              )}
            </Button>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Label htmlFor="webhook-payload">Payload</Label>
              <Badge variant={parsedPayload.error === null ? "success" : "error"}>
                {parsedPayload.error === null ? "Valid JSON" : "Invalid JSON"}
              </Badge>
              <div className="ml-auto flex gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={payloadText === samplePayloadText(selectedEvent)}
                  onClick={() => setPayloadText(samplePayloadText(selectedEvent))}
                >
                  <RotateCcw aria-hidden="true" /> Reset
                </Button>
                <Button variant="ghost" size="sm" onClick={handleCopyPayload}>
                  <Copy aria-hidden="true" /> Copy
                </Button>
              </div>
            </div>
            <textarea
              id="webhook-payload"
              value={payloadText}
              onChange={(event) => setPayloadText(event.target.value)}
              rows={14}
              spellCheck={false}
              aria-invalid={parsedPayload.error !== null}
              aria-describedby="webhook-payload-hint"
              className={cn(
                "w-full resize-y focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive",
                CODE_PANE,
              )}
            />
            <p
              id="webhook-payload-hint"
              className={cn("text-xs", parsedPayload.error === null ? "text-muted-foreground" : "text-status-down")}
            >
              {parsedPayload.error ?? "Edit the sample to test your own data. It is signed and sent as compact JSON."}
            </p>
          </div>

          {response && (
            <div
              role="status"
              className={cn(
                "space-y-4 rounded-xl border border-l-4 p-4 animate-in fade-in slide-in-from-top-2 duration-300 motion-reduce:animate-none",
                isSuccessStatus(response.status) ? "border-status-ok-border" : "border-status-down-border",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-foreground">
                  Response: {response.status === 0 ? "0 (Network Error)" : `${response.status} ${response.statusText}`}
                </span>
                {isSuccessStatus(response.status) ? (
                  <Badge variant="success"><CheckCircle2 aria-hidden="true" /> Delivered</Badge>
                ) : (
                  <Badge variant="error">
                    <AlertCircle aria-hidden="true" /> {response.status === 0 ? "Not delivered" : "HTTP Error"}
                  </Badge>
                )}
              </div>

              <div className="space-y-1">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Headers</p>
                <div className={cn("max-h-48 overflow-auto", CODE_PANE)}>
                  {Object.entries(response.headers).map(([key, value]) => (
                    <div key={key} className="break-all">
                      <span className="text-code-muted">{key}: </span>{value}
                    </div>
                  ))}
                  {Object.keys(response.headers).length === 0 && (
                    <span className="text-code-muted">No readable headers</span>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Body</p>
                <pre className={cn("max-h-80 overflow-auto", CODE_PANE)}>
                  {response.body === "" ? <span className="text-code-muted">Empty body</span> : formatBody(response.body)}
                </pre>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delivery History */}
      <Card className="border border-border bg-card shadow-sm">
        <CardHeader>
          <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
            <Clock className="w-4 h-4 text-primary" /> Delivery History
          </CardTitle>
          <CardDescription>Recent webhook test delivery attempts.</CardDescription>
        </CardHeader>
        <CardContent>
          {deliveryLog.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No deliveries yet. Send a test event above.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>Target Endpoint</TableHead>
                  <TableHead>Event Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>HTTP Status / Result</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {deliveryLog.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="font-mono text-xs">
                      {entry.timestamp.toLocaleTimeString()}
                    </TableCell>
                    <TableCell className="font-mono text-xs max-w-[200px] truncate" title={entry.targetUrl}>
                      {entry.targetUrl}
                    </TableCell>
                    <TableCell className="font-medium">{entry.eventType}</TableCell>
                    <TableCell>
                      <Badge variant={entry.status === "success" ? "success" : "error"}>
                        {entry.status === "success" ? "Delivered" : "Failed"}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {entry.statusCode} {entry.resultType && `(${entry.resultType})`}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

    </div>
  );
}
