"use client";
import { useState, useCallback, useRef, useEffect } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  NetworkTooltip,
  Skeleton,
} from "@/components/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BookOpen, Code2, Globe, Key, Plus, RefreshCcw, Terminal } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/shared";
import { useNotify } from "@/lib/hooks/useNotify";
import { apiClient } from "@/lib/api/axios";
import { useOfflineStore } from "@/lib/store/offlineStore";
import { cn } from "@/lib/utils";
import { STATUS_TONE_BADGE, type StatusTone } from "@/lib/status/palette";
import { ApiKeyCard, type ApiKey } from "@/components/developers/ApiKeyCard";
import {
  KeyEnvironmentBadge,
  environmentFromPrefix,
  type KeyEnvironment,
} from "@/components/developers/KeyEnvironmentBadge";
import { KeySecretDialog } from "@/components/developers/KeySecretDialog";
import { RevokeKeyDialog } from "@/components/developers/RevokeKeyDialog";
import { RateLimitDisplay } from "@/components/developers/RateLimitDisplay";
import { WebhookTester } from "@/components/developers/WebhookTester";
import { SignatureVerifier } from "@/components/developers/SignatureVerifier";

const CodeExample = dynamic(
  () =>
    import("@/components/developers/CodeExample").then((m) => ({
      default: m.CodeExample,
    })),
  {
    loading: () => <Skeleton className="h-64 rounded-xl" />,
  },
);

const initialKeys: ApiKey[] = [
  {
    id: "key_01",
    name: "Production Key",
    prefix: "bp_live_",
    suffix: "...a4f9",
    created: "2026-01-01",
    lastUsed: "2 hours ago",
    type: "live",
    scope: "full",
  },
  {
    id: "key_02",
    name: "Sandbox Key",
    prefix: "bp_test_",
    suffix: "...c2d8",
    created: "2026-01-05",
    lastUsed: "5 days ago",
    type: "test",
    scope: "read_write",
  },
];

const QUICK_LINKS: {
  icon: typeof Globe;
  label: string;
  desc: string;
  href: string;
  tone: StatusTone;
}[] = [
  {
    icon: BookOpen,
    label: "API Reference",
    desc: "Full REST API specifications",
    href: "/docs/api",
    tone: "warn",
  },
  {
    icon: Globe,
    label: "Webhooks",
    desc: "Real-time event subscriptions",
    href: "/docs#webhook-integration",
    tone: "info",
  },
  {
    icon: Code2,
    label: "SDK Libraries",
    desc: "Node.js, Python, PHP, Go",
    href: "/sdks",
    tone: "ok",
  },
];

const ENVIRONMENT_LABELS: Record<KeyEnvironment, string> = {
  test: "Sandbox (bp_test_)",
  live: "Live (bp_live_)",
};

const SANDBOX_ENDPOINTS = [
  { label: "Sandbox Endpoint URL", url: "https://sandbox.api.bettapay.io/v1" },
  { label: "Stellar Testnet Horizon URL", url: "https://horizon-testnet.stellar.org" },
];

/** Request a key from the API and split the response into row data and secret. */
async function requestApiKey(
  name: string,
  type: KeyEnvironment,
): Promise<{ apiKey: ApiKey; secret: string }> {
  const response = await apiClient.post("/api/keys", { name, type });
  const resData = response?.data?.data || response?.data || {};
  const secret =
    resData.key || resData.rawKey || resData.apiKey || resData.secretKey;
  if (typeof secret !== "string" || !secret.trim()) {
    throw new Error("The API created the key but did not return its one-time secret. Please contact support before retrying.");
  }
  const prefix = resData.prefix || (type === "live" ? "bp_live_" : "bp_test_");
  return {
    secret,
    apiKey: {
      id: resData.id || `key_${Date.now()}`,
      name: resData.name || name,
      prefix,
      suffix: resData.suffix || `...${secret.slice(-4)}`,
      created: resData.created || new Date().toISOString().slice(0, 10),
      lastUsed: resData.lastUsed || "Never",
      type: resData.type || environmentFromPrefix(prefix),
      scope: resData.scope || "full",
    },
  };
}

export default function DevelopersPage() {
  const [keys, setKeys] = useState(initialKeys);
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isOnline = useOfflineStore((s) => s.isOnline);
  const notify = useNotify();

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  const [webhookUrl, setWebhookUrl] = useState(
    "https://your-app.com/webhooks/bettapay",
  );

  // Create Key Dialog
  const [isCreateKeyOpen, setIsCreateKeyOpen] = useState(false);
  const [newKeyName, setNewKeyName] = useState("");
  const [newKeyType, setNewKeyType] = useState<KeyEnvironment>("test");
  const [isCreatingKey, setIsCreatingKey] = useState(false);

  // One-time secret returned by create and rotate
  const [createdSecret, setCreatedSecret] = useState<{
    secret: string;
    environment: KeyEnvironment;
  } | null>(null);

  // Rotate and revoke confirmations
  const [keyToRotate, setKeyToRotate] = useState<ApiKey | null>(null);
  const [isRotatingKey, setIsRotatingKey] = useState(false);
  const [keyToRevoke, setKeyToRevoke] = useState<ApiKey | null>(null);

  const handleCopy = useCallback(
    async (text: string, id?: string) => {
      try {
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
        } else {
          throw new Error("Clipboard API not available");
        }
        if (copyTimeoutRef.current) {
          clearTimeout(copyTimeoutRef.current);
        }
        if (id) {
          setCopiedKeyId(id);
          copyTimeoutRef.current = setTimeout(() => {
            setCopiedKeyId(null);
            copyTimeoutRef.current = null;
          }, 2000);
        }
        notify.success("Copied to clipboard");
      } catch {
        notify.error("Failed to copy to clipboard");
      }
    },
    [notify],
  );
  const handleCodeCopy = useCallback(
    (ok: boolean) => {
      if (ok) notify.success("Copied to clipboard");
      else notify.error("Failed to copy to clipboard");
    },
    [notify],
  );

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newKeyName.trim();
    if (!name) {
      notify.error("Please enter a key name");
      return;
    }

    setIsCreatingKey(true);
    try {
      const { apiKey, secret } = await requestApiKey(name, newKeyType);
      setKeys((prev) => [apiKey, ...prev]);
      setIsCreateKeyOpen(false);
      setNewKeyName("");
      setCreatedSecret({ secret, environment: apiKey.type });
      notify.success("API key generated successfully");
    } catch (err: unknown) {
      notify.error(err instanceof Error ? err.message : "Failed to generate API key");
    } finally {
      setIsCreatingKey(false);
    }
  };

  // Rotation issues a replacement with the same name and environment and leaves
  // the old key in place, so integrations can switch over before it is revoked.
  const handleRotateKey = async () => {
    if (!keyToRotate) return;

    setIsRotatingKey(true);
    try {
      const { apiKey, secret } = await requestApiKey(keyToRotate.name, keyToRotate.type);
      setKeys((prev) => [
        apiKey,
        ...prev.map((k) => (k.id === keyToRotate.id ? { ...k, replaced: true } : k)),
      ]);
      setKeyToRotate(null);
      setCreatedSecret({ secret, environment: apiKey.type });
      notify.success("Replacement key generated");
    } catch (err: unknown) {
      notify.error(err instanceof Error ? err.message : "Failed to rotate API key");
    } finally {
      setIsRotatingKey(false);
    }
  };

  const handleRevokeKey = () => {
    if (!keyToRevoke) return;
    setKeys((prev) => prev.filter((k) => k.id !== keyToRevoke.id));
    setKeyToRevoke(null);
    notify.info("API key revoked");
  };

  return (
    <div className="space-y-8 pb-8">
      <PageHeader
        eyebrow="Integration"
        title="Developers & API"
        description="Manage API keys, inspect webhooks, access sandbox credentials, and integrate SDKs."
      />

      {/* Quick links */}
      <nav aria-label="Developer resources" className="grid gap-3 sm:grid-cols-3">
        {QUICK_LINKS.map(({ icon: Icon, label, desc, href, tone }) => (
          <Link
            key={label}
            href={href}
            className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-card transition-shadow hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-lg border",
                STATUS_TONE_BADGE[tone],
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-foreground">{label}</span>
              <span className="block text-xs text-muted-foreground">{desc}</span>
            </span>
          </Link>
        ))}
      </nav>

      <RateLimitDisplay />

      {/* API Keys */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="size-4 text-primary" aria-hidden="true" /> API Keys
          </CardTitle>
          <CardDescription>
            Authentication tokens for server-to-server API calls. Full secrets are
            shown once, when a key is created or rotated.
          </CardDescription>
          <CardAction>
            <NetworkTooltip show={!isOnline}>
              <Button
                size="sm"
                disabled={!isOnline}
                aria-disabled={!isOnline}
                onClick={() => setIsCreateKeyOpen(true)}
              >
                <Plus aria-hidden="true" /> New Key
              </Button>
            </NetworkTooltip>
          </CardAction>
        </CardHeader>
        <CardContent>
          {keys.length === 0 ? (
            <EmptyState
              compact
              icon={Key}
              title="No API keys"
              description="Create a sandbox key to start testing your integration."
            />
          ) : (
            <ul className="space-y-3">
              {keys.map((key) => (
                <ApiKeyCard
                  key={key.id}
                  apiKey={key}
                  copied={copiedKeyId === key.id}
                  canRotate={isOnline}
                  onCopy={() => void handleCopy(`${key.prefix}${key.suffix}`, key.id)}
                  onRotate={() => setKeyToRotate(key)}
                  onRevoke={() => setKeyToRevoke(key)}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Sandbox Credentials Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            <Terminal className="size-4 text-primary" aria-hidden="true" />
            Sandbox Credentials & Testnet
            <KeyEnvironmentBadge environment="test" />
          </CardTitle>
          <CardDescription>
            Use these endpoints with a sandbox key to test payment links and SEP-24
            anchor flows safely.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          {SANDBOX_ENDPOINTS.map(({ label, url }) => (
            <div key={label} className="min-w-0 rounded-xl border border-border bg-muted p-4">
              <p className="text-xs font-medium text-muted-foreground">{label}</p>
              <p className="mt-1 break-all font-mono text-xs font-semibold text-foreground">
                {url}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Quickstart code */}
      <CodeExample onCopyResult={handleCodeCopy} />

      {/* Webhook Endpoint URL Config */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="size-4 text-primary" aria-hidden="true" /> Webhook Endpoint
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Input
            aria-label="Webhook endpoint URL"
            type="url"
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
            className="font-mono sm:flex-1"
          />
          <Button onClick={() => notify.success("Webhook endpoint updated")}>Save</Button>
        </CardContent>
      </Card>

      <WebhookTester initialEndpointUrl={webhookUrl} />

      <SignatureVerifier />

      {/* New API Key Dialog */}
      <Dialog open={isCreateKeyOpen} onOpenChange={setIsCreateKeyOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Generate API Key</DialogTitle>
            <DialogDescription>
              Create a new API key for backend integrations.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateKey} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-key-name">Key Name</Label>
              <Input
                id="new-key-name"
                placeholder="e.g. Node.js Payment Worker"
                value={newKeyName}
                onChange={(e) => setNewKeyName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-key-environment">Environment</Label>
              <Select
                items={ENVIRONMENT_LABELS}
                value={newKeyType}
                onValueChange={(val) => val && setNewKeyType(val as KeyEnvironment)}
              >
                <SelectTrigger id="new-key-environment" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="test">{ENVIRONMENT_LABELS.test}</SelectItem>
                  <SelectItem value="live">{ENVIRONMENT_LABELS.live}</SelectItem>
                </SelectContent>
              </Select>
              {newKeyType === "live" && (
                <p className="text-xs text-status-warn">
                  Live keys move real funds. Use a sandbox key for testing.
                </p>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setIsCreateKeyOpen(false)}
                disabled={isCreatingKey}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isCreatingKey}>
                {isCreatingKey && (
                  <RefreshCcw className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                )}
                {isCreatingKey ? "Generating..." : "Generate Key"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Rotate confirmation */}
      <Dialog
        open={keyToRotate !== null}
        onOpenChange={(open) => !open && !isRotatingKey && setKeyToRotate(null)}
      >
        {keyToRotate && (
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Rotate {keyToRotate.name}?</DialogTitle>
              <DialogDescription>
                This generates a replacement key. The current key keeps working until
                you revoke it, so you can update your integration first.
              </DialogDescription>
            </DialogHeader>
            <KeyEnvironmentBadge environment={keyToRotate.type} />
            <DialogFooter>
              <Button
                variant="ghost"
                onClick={() => setKeyToRotate(null)}
                disabled={isRotatingKey}
              >
                Cancel
              </Button>
              <Button onClick={() => void handleRotateKey()} disabled={isRotatingKey}>
                {isRotatingKey && (
                  <RefreshCcw className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                )}
                {isRotatingKey ? "Generating..." : "Generate replacement"}
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      <RevokeKeyDialog
        apiKey={keyToRevoke && { name: keyToRevoke.name, environment: keyToRevoke.type }}
        onCancel={() => setKeyToRevoke(null)}
        onConfirm={handleRevokeKey}
      />

      {createdSecret && (
        <KeySecretDialog
          secret={createdSecret.secret}
          environment={createdSecret.environment}
          copied={copiedKeyId === "full_key"}
          onCopy={() => void handleCopy(createdSecret.secret, "full_key")}
          onClose={() => setCreatedSecret(null)}
        />
      )}
    </div>
  );
}
