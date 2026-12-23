"use client";

import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Toggle,
} from '@/components/ui';
import { Bell, Eye, EyeOff, Globe, Key, Loader2, Lock, LogOut, Percent, Plus, RefreshCcw, Shield, ShieldCheck, Trash2, User } from 'lucide-react';
import { EmptyState, PageHeader } from '@/components/shared';
import { useAuthStore } from '@/lib/store/authStore';
import { KybDocumentsPanel } from '@/components/kyc/KybDocumentsPanel';
import { isSettlementConfigUnlocked } from '@/lib/kyc/status';
import { useRouter } from 'next/navigation';
import { useNotify } from '@/lib/hooks/useNotify';
import { cn } from '@/lib/utils';
import { ROUTES } from '@/lib/navigation/routes';
import { ProfileEditor } from '@/components/settings/ProfileEditor';
import { SettingsField, fieldAria } from '@/components/settings/SettingsField';
import { KeyEnvironmentBadge, environmentFromPrefix } from '@/components/developers/KeyEnvironmentBadge';
import { RevokeKeyDialog } from '@/components/developers/RevokeKeyDialog';
import { useMerchantProfile } from '@/lib/api/hooks';
import { apiClient } from '@/lib/api/axios';
import { getErrorMessage } from '@/lib/utils/apiError';
import type { MerchantProfileFormValues } from '@/lib/utils/validation';
import { validateWebhookUrl } from '@/lib/webhooks/validateUrl';

const tabs = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'kyb', label: 'Verification', icon: ShieldCheck },
  { id: 'fees', label: 'Fee Rules', icon: Percent },
  { id: 'webhooks', label: 'Webhooks', icon: Globe },
  { id: 'api-keys', label: 'API Keys', icon: Key },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'security', label: 'Security', icon: Shield },
];

const notificationOptions = [
  { id: 'paymentReceived', label: 'Payment received', desc: 'Get notified when a payment is completed' },
  { id: 'settlementProcessed', label: 'Settlement processed', desc: 'Notification when USDC → NGN settlement is done' },
  { id: 'failedTransactions', label: 'Failed transactions', desc: 'Alert on failed or reversed payments' },
  { id: 'fxRateChanges', label: 'FX rate changes', desc: 'Notify on significant rate movements (±5%)' },
];

const FEE_TYPE_LABELS = {
  percentage: 'Percentage Fee (0.5% standard)',
  flat: 'Flat Per-Transaction Fee ($1.00 USDC)',
};

const SCOPE_LABELS = {
  read: 'Read Only',
  write: 'Read & Write',
  admin: 'Full Admin',
};

function webhookUrlError(value: string): string | null {
  const result = validateWebhookUrl(value, {
    allowPrivate: process.env.NODE_ENV === 'development',
  });
  return result.valid ? null : (result.reason ?? 'Invalid webhook URL');
}

export default function SettingsPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('profile');
  const activeTabRef = useRef<HTMLButtonElement>(null);

  // Keep the selected tab visible in the horizontally scrolling mobile bar.
  useEffect(() => {
    activeTabRef.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [activeTab]);
  const { user, logout } = useAuthStore();
  const notify = useNotify();

  // Settlement rule configuration (the fee-rules editor) is gated until the
  // merchant's KYB verification has at least been submitted (issue #458).
  const settlementConfigUnlocked = isSettlementConfigUnlocked(user?.kybStatus);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const {
    data: profileData,
    isLoading: profileLoading,
    refetch: refetchProfile,
  } = useMerchantProfile(user?.id);

  // Track whether any non-profile tab has unsaved changes so we can guard
  // against accidental navigation. ProfileEditor tracks its own dirty state
  // internally via react-hook-form isDirty; we surface a parallel flag here
  // for the fee/webhook tabs which use uncontrolled local state.
  const tabDirtyRef = useRef(false);

  // Register a beforeunload guard that fires when the user closes the tab or
  // navigates away via the browser address bar.
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (tabDirtyRef.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  // Fee Rules State
  const [feeType, setFeeType] = useState<'percentage' | 'flat'>('percentage');
  const [feeRate, setFeeRate] = useState('0.5');
  const [minThreshold, setMinThreshold] = useState('10');
  const [isSavingFees, setIsSavingFees] = useState(false);
  const [feeValidationError, setFeeValidationError] = useState<string | null>(null);
  const savingFeesRef = useRef(false);

  const feeErrors = useMemo(() => {
    const errors: { feeRate?: string; minThreshold?: string } = {};
    const rate = Number(feeRate);
    const threshold = Number(minThreshold);

    if (!feeRate.trim() || !Number.isFinite(rate) || rate < 0) {
      errors.feeRate = 'Enter a valid fee rate of zero or more';
    } else if (feeType === 'percentage' && rate > 100) {
      errors.feeRate = 'Percentage fees cannot exceed 100%';
    }

    if (!minThreshold.trim() || !Number.isFinite(threshold) || threshold < 0) {
      errors.minThreshold = 'Enter a valid threshold of zero or more';
    }

    return errors;
  }, [feeType, feeRate, minThreshold]);

  const handleSaveFees = useCallback(async () => {
    if (!user?.id || !settlementConfigUnlocked || savingFeesRef.current || Object.keys(feeErrors).length > 0) return;

    savingFeesRef.current = true;
    setIsSavingFees(true);
    setFeeValidationError(null);

    try {
      await apiClient.patch(`/api/merchants/${encodeURIComponent(user.id)}/fees`, {
        feeType,
        feeRate: Number(feeRate),
        minThreshold: Number(minThreshold),
      });
      notify.success('Fee rules updated');
      tabDirtyRef.current = false;
    } catch (error: unknown) {
      const apiMessage =
        (error as { response?: { data?: { error?: string; message?: string } } })
          ?.response?.data?.error ??
        (error as { response?: { data?: { error?: string; message?: string } } })
          ?.response?.data?.message ??
        getErrorMessage(error);

      setFeeValidationError(apiMessage);
      notify.error(apiMessage);
    } finally {
      savingFeesRef.current = false;
      setIsSavingFees(false);
    }
  }, [feeErrors, feeRate, feeType, minThreshold, notify, settlementConfigUnlocked, user?.id]);

  // Webhook Config State
  const [webhookUrl, setWebhookUrl] = useState('https://example.com/webhooks/bettapay');
  const [isTestingWebhook, setIsTestingWebhook] = useState(false);
  const webhookUrlValidationError = webhookUrlError(webhookUrl);
  const [webhookSecret, setWebhookSecret] = useState('whsec_live_9876543210abcdef');
  const [showSecret, setShowSecret] = useState(false);
  // API Keys State
  const [apiKeys, setApiKeys] = useState([
    { id: 'key_1', name: 'Production Backend', prefix: 'bp_live_', scopes: ['read', 'write'], created: '2026-06-01' },
    { id: 'key_2', name: 'Staging Integration', prefix: 'bp_test_', scopes: ['read'], created: '2026-07-10' },
  ]);
  const [keyToRevoke, setKeyToRevoke] = useState<string | null>(null);
  const pendingRevoke = apiKeys.find((key) => key.id === keyToRevoke);
  const [newKeyModal, setNewKeyModal] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyScope, setNewKeyScope] = useState('write');

  // Security State & Validation
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  // Errors stay hidden until a field is edited, so the tab does not open in red.
  const [passwordTouched, setPasswordTouched] = useState({
    current: false,
    newPass: false,
    confirm: false,
  });

  // Derived live errors for immediate feedback (used for rendering)
  const passwordErrors = useMemo<{
    current?: string;
    newPass?: string;
    confirm?: string;
  }>(() => {
    const errors: { current?: string; newPass?: string; confirm?: string } = {};

    if (!currentPassword) {
      errors.current = 'Current password is required';
    }

    if (newPassword.length < 8) {
      errors.newPass = 'Password must be at least 8 characters long';
    } else if (!/[0-9]/.test(newPassword)) {
      errors.newPass = 'Password must contain at least one number';
    } else if (!/[A-Z]/.test(newPassword)) {
      errors.newPass = 'Password must contain at least one uppercase letter';
    }

    if (confirmNewPassword !== newPassword) {
      errors.confirm = 'Passwords do not match';
    }

    return errors;
  }, [currentPassword, newPassword, confirmNewPassword]);

  const validatePassword = useCallback(() => {
    return Object.keys(passwordErrors).length === 0;
  }, [passwordErrors]);

  const isPasswordValid = useMemo(() => {
    return (
      currentPassword.length > 0 &&
      newPassword.length >= 8 &&
      /[0-9]/.test(newPassword) &&
      /[A-Z]/.test(newPassword) &&
      confirmNewPassword === newPassword
    );
  }, [currentPassword, newPassword, confirmNewPassword]);

  const handlePasswordChange = useCallback(async () => {
    if (!validatePassword()) return;
    setIsSubmitting(true);
    try {
      await apiClient.post('/api/auth/change-password', {
        currentPassword,
        newPassword,
      });
      notify.success('Password updated');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordTouched({ current: false, newPass: false, confirm: false });
    } catch (err: unknown) {
      const apiMessage =
        (err as { response?: { data?: { error?: string; message?: string } } })
          ?.response?.data?.error ??
        (err as { response?: { data?: { error?: string; message?: string } } })
          ?.response?.data?.message;
      notify.error(apiMessage ?? 'Current password is incorrect or the request failed');
    } finally {
      setIsSubmitting(false);
    }
  }, [currentPassword, newPassword, validatePassword, notify]);

  const [notificationPreferences, setNotificationPreferences] = useState<Record<string, boolean>>({
    paymentReceived: true,
    settlementProcessed: true,
    failedTransactions: true,
    fxRateChanges: true,
  });

  useEffect(() => {
    const syncPreferences = async () => {
      try {
        const response = await fetch('/api/notifications', { cache: 'no-store' });
        const payload = await response.json();

        if (payload?.preferences) {
          setNotificationPreferences({
            paymentReceived: payload.preferences.settlement ?? true,
            settlementProcessed: payload.preferences.settlement ?? true,
            failedTransactions: payload.preferences.webhook_failure ?? true,
            fxRateChanges: payload.preferences.rate_alert ?? true,
          });
        }
      } catch {
        // ignore failed sync; keep client defaults
      }
    };

    syncPreferences();
  }, []);

  const handleNotificationPreferenceToggle = useCallback(async (id: string) => {
    const nextPreferences = {
      ...notificationPreferences,
      [id]: !notificationPreferences[id],
    };

    setNotificationPreferences(nextPreferences);

    const mappedPreferences = {
      settlement: nextPreferences.paymentReceived || nextPreferences.settlementProcessed,
      webhook_failure: nextPreferences.failedTransactions,
      rate_alert: nextPreferences.fxRateChanges,
      kyc: true,
    };

    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'set_preferences', preferences: mappedPreferences }),
    });
  }, [notificationPreferences]);

  const handleLogout = useCallback(() => {
    logout();
    notify.success('Logged out successfully');
    router.push(ROUTES.LOGIN);
  }, [logout, notify, router]);

  const handleTabChange = useCallback((id: string) => {
    // Guard against switching tabs when fee/webhook state is dirty.
    // ProfileEditor handles its own dirty guard internally.
    if (savingFeesRef.current) return;
    if (tabDirtyRef.current) {
      const confirmed = window.confirm(
        'You have unsaved changes. Leave this tab and discard them?'
      );
      if (!confirmed) return;
      tabDirtyRef.current = false;
    }
    setActiveTab(id);
  }, []);

  const handleProfileSubmit = useCallback(async (data: MerchantProfileFormValues) => {
    if (!user?.id) throw new Error('Sign in to update your profile');
    setIsSubmitting(true);
    try {
      await apiClient.patch(`/api/merchants/${user.id}`, data);
      notify.success('Profile updated');
      refetchProfile();
    } catch (err: unknown) {
      const apiMessage =
        (err as { response?: { data?: { error?: string; message?: string } } })
          ?.response?.data?.error ??
        (err as { response?: { data?: { error?: string; message?: string } } })
          ?.response?.data?.message;
      const message = apiMessage ?? getErrorMessage(err);
      notify.error(message);
      throw new Error(message);
    } finally {
      setIsSubmitting(false);
    }
  }, [user?.id, notify, refetchProfile]);

  const handleRotateWebhookSecret = () => {
    const nextSecret = `whsec_live_${Math.random().toString(36).substring(2, 18)}`;
    setWebhookSecret(nextSecret);
    notify.success('Webhook signing secret rotated');
  };

  const handleTestWebhook = async () => {
    if (webhookUrlValidationError) {
      notify.error(webhookUrlValidationError);
      return;
    }
    setIsTestingWebhook(true);
    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'ping', created_at: new Date().toISOString() }),
      });
      if (!response.ok) throw new Error(`Endpoint returned HTTP ${response.status}`);
      notify.success(`Webhook endpoint responded with HTTP ${response.status}`);
    } catch (err: unknown) {
      notify.error(err instanceof Error ? `Webhook ping failed: ${err.message}` : 'Webhook ping failed');
    } finally {
      setIsTestingWebhook(false);
    }
  };

  const handleCreateApiKey = () => {
    if (!newKeyName.trim()) {
      notify.error('Key name is required');
      return;
    }
    const newKey = {
      id: `key_${Date.now()}`,
      name: newKeyName,
      prefix: 'bp_live_',
      scopes: [newKeyScope],
      created: new Date().toISOString().slice(0, 10),
    };
    setApiKeys([...apiKeys, newKey]);
    setNewKeyModal(false);
    setNewKeyName('');
    notify.success('API key created successfully');
  };

  const handleRevokeKey = () => {
    setApiKeys((prev) => prev.filter((key) => key.id !== keyToRevoke));
    setKeyToRevoke(null);
    notify.info('API key revoked');
  };

  return (
    <div className="space-y-8 pb-8">
      <PageHeader
        eyebrow="Account"
        title="Settings"
        description="Manage your account, business profile, fee rules, webhooks, and security."
      />

      <div className="flex flex-col gap-6 lg:flex-row">
        {/* Section navigation: a scrollable tab bar on mobile, a sidebar on desktop */}
        <nav
          aria-label="Settings sections"
          className="flex min-w-0 gap-1 overflow-x-auto border-b border-border p-1 lg:w-52 lg:shrink-0 lg:flex-col lg:self-start lg:overflow-visible lg:border-b-0 lg:p-0"
        >
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              ref={activeTab === id ? activeTabRef : undefined}
              type="button"
              aria-current={activeTab === id ? 'page' : undefined}
              onClick={() => handleTabChange(id)}
              className={cn(
                'flex min-h-11 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg border px-3 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                activeTab === id
                  ? 'border-primary bg-[color-mix(in_srgb,var(--primary)_12%,transparent)] text-foreground'
                  : 'border-transparent text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              <Icon
                className={cn('size-4', activeTab === id && 'text-amber-700 dark:text-primary')}
                aria-hidden="true"
              />
              {label}
            </button>
          ))}
          <Button
            variant="ghost"
            onClick={handleLogout}
            className="justify-start gap-2.5 px-3 text-destructive hover:bg-status-down-bg hover:text-status-down lg:mt-4"
          >
            <LogOut aria-hidden="true" /> Log out
          </Button>
        </nav>

        {/* Tab content */}
        <div className="flex-1 min-w-0">
          {activeTab === 'profile' && (
            <ProfileEditor
              initialData={profileData}
              isLoading={profileLoading}
              onSubmit={handleProfileSubmit}
              isSubmitting={isSubmitting}
            />
          )}

          {activeTab === 'kyb' && (
            <KybDocumentsPanel
              merchantId={user?.id ?? ''}
              variant="settings"
              allowSimulatedReview
            />
          )}

          {activeTab === 'fees' && !settlementConfigUnlocked && (
            <Card>
              <CardHeader>
                <CardTitle>Fee Rules Editor</CardTitle>
                <CardDescription>Configure auto-deducted processing fee rules and settlement thresholds</CardDescription>
              </CardHeader>
              <CardContent>
                <Alert variant="warning">
                  <Lock aria-hidden="true" />
                  <AlertTitle>Verify your business to configure settlement rules</AlertTitle>
                  <AlertDescription>
                    Settlement rule configuration unlocks once your KYB verification
                    has been submitted for review.{' '}
                    <button
                      type="button"
                      onClick={() => setActiveTab('kyb')}
                      className="rounded-sm font-semibold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      Go to Verification
                    </button>
                  </AlertDescription>
                </Alert>
              </CardContent>
            </Card>
          )}

          {activeTab === 'fees' && settlementConfigUnlocked && (
            <Card>
              <CardHeader>
                <CardTitle>Fee Rules Editor</CardTitle>
                <CardDescription>Configure auto-deducted processing fee rules and settlement thresholds</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <SettingsField id="fee-type" label="Fee Deduction Model">
                  <Select
                    items={FEE_TYPE_LABELS}
                    value={feeType}
                    disabled={isSavingFees}
                    onValueChange={(val) => { if (val === 'percentage' || val === 'flat') { setFeeType(val); tabDirtyRef.current = true; } }}
                  >
                    <SelectTrigger id="fee-type" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="percentage">{FEE_TYPE_LABELS.percentage}</SelectItem>
                      <SelectItem value="flat">{FEE_TYPE_LABELS.flat}</SelectItem>
                    </SelectContent>
                  </Select>
                </SettingsField>

                <div className="grid gap-5 sm:grid-cols-2">
                  <SettingsField
                    id="fee-rate"
                    label={`Fee Rate (${feeType === 'percentage' ? '%' : 'USDC'})`}
                    error={feeErrors.feeRate}
                  >
                    <Input
                      {...fieldAria('fee-rate', feeErrors.feeRate)}
                      type="number"
                      id="fee-rate"
                      min="0"
                      step="any"
                      numeric
                      disabled={isSavingFees}
                      max={feeType === 'percentage' ? 100 : undefined}
                      value={feeRate}
                      onChange={(e) => { setFeeRate(e.target.value); setFeeValidationError(null); tabDirtyRef.current = true; }}
                    />
                  </SettingsField>
                  <SettingsField
                    id="fee-threshold"
                    label="Min Settlement Threshold (USDC)"
                    error={feeErrors.minThreshold}
                  >
                    <Input
                      {...fieldAria('fee-threshold', feeErrors.minThreshold)}
                      type="number"
                      id="fee-threshold"
                      min="0"
                      step="any"
                      numeric
                      disabled={isSavingFees}
                      value={minThreshold}
                      onChange={(e) => { setMinThreshold(e.target.value); setFeeValidationError(null); tabDirtyRef.current = true; }}
                    />
                  </SettingsField>
                </div>

                {feeValidationError && (
                  <p role="alert" className="text-xs text-destructive">{feeValidationError}</p>
                )}

                <Button
                  className="w-full sm:w-auto"
                  onClick={handleSaveFees}
                  disabled={isSavingFees || !user?.id || Object.keys(feeErrors).length > 0}
                  aria-busy={isSavingFees}
                >
                  {isSavingFees && <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                  {isSavingFees ? 'Saving...' : 'Save Fee Rules'}
                </Button>
              </CardContent>
            </Card>
          )}

          {activeTab === 'webhooks' && (
            <Card>
              <CardHeader>
                <CardTitle>Webhook Configuration</CardTitle>
                <CardDescription>Manage your HTTPS notification endpoint and signing secrets</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <SettingsField
                  id="webhook-url"
                  label="Webhook Endpoint URL"
                  error={webhookUrlValidationError}
                >
                  <Input
                    {...fieldAria('webhook-url', webhookUrlValidationError)}
                    id="webhook-url"
                    type="url"
                    value={webhookUrl}
                    onChange={(e) => { setWebhookUrl(e.target.value); tabDirtyRef.current = true; }}
                    className="font-mono"
                  />
                </SettingsField>

                <SettingsField id="webhook-secret" label="Signing Secret">
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      id="webhook-secret"
                      type={showSecret ? 'text' : 'password'}
                      value={webhookSecret}
                      readOnly
                      className="min-w-48 flex-1 bg-muted font-mono"
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label={showSecret ? 'Hide signing secret' : 'Show signing secret'}
                      onClick={() => setShowSecret(!showSecret)}
                    >
                      {showSecret ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                    </Button>
                    <Button variant="outline" onClick={handleRotateWebhookSecret}>
                      <RefreshCcw aria-hidden="true" /> Rotate Secret
                    </Button>
                  </div>
                </SettingsField>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button
                    disabled={Boolean(webhookUrlValidationError)}
                    onClick={async () => {
                      if (webhookUrlValidationError) {
                        notify.error(webhookUrlValidationError);
                        return;
                      }
                      try {
                        await apiClient.patch('/api/merchants/webhook', { url: webhookUrl });
                        notify.success('Webhook URL saved');
                        tabDirtyRef.current = false;
                      } catch (err: unknown) {
                        const apiMessage =
                          (err as { response?: { data?: { error?: string; message?: string } } })
                            ?.response?.data?.error ??
                          (err as { response?: { data?: { error?: string; message?: string } } })
                            ?.response?.data?.message;
                        notify.error(apiMessage ?? 'Failed to save webhook URL — ensure it is a valid HTTPS endpoint');
                      }
                    }}
                  >
                    Save Webhook Config
                  </Button>
                  <Button variant="outline" onClick={handleTestWebhook} disabled={Boolean(webhookUrlValidationError) || isTestingWebhook}>
                    {isTestingWebhook ? 'Testing…' : 'Test Ping Webhook'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === 'api-keys' && (
            <Card>
              <CardHeader>
                <CardTitle>API Keys Management</CardTitle>
                <CardDescription>Create, scope, and revoke API access keys</CardDescription>
                <CardAction>
                  <Button size="sm" onClick={() => setNewKeyModal(true)}>
                    <Plus aria-hidden="true" /> Create API Key
                  </Button>
                </CardAction>
              </CardHeader>
              <CardContent>
                {apiKeys.length === 0 ? (
                  <EmptyState
                    compact
                    icon={Key}
                    title="No API keys"
                    description="Create a key to connect your backend."
                  />
                ) : (
                  <ul className="space-y-3">
                    {apiKeys.map((key) => (
                      <li key={key.id} className="flex items-start justify-between gap-3 rounded-xl border border-border p-4">
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="break-words text-sm font-semibold text-foreground">{key.name}</p>
                            <KeyEnvironmentBadge environment={environmentFromPrefix(key.prefix)} />
                          </div>
                          <p className="break-all font-mono text-xs text-muted-foreground">{key.prefix}••••••••••••••••</p>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {key.scopes.map((scope) => (
                              <Badge key={scope} variant="neutral">{scope}</Badge>
                            ))}
                            <span className="text-xs text-muted-foreground">Created {key.created}</span>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Revoke ${key.name}`}
                          onClick={() => setKeyToRevoke(key.id)}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 aria-hidden="true" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === 'notifications' && (
            <Card>
              <CardHeader>
                <CardTitle>Notification Preferences</CardTitle>
                <CardDescription>Choose which events send you a notification</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {notificationOptions.map(({ id, label, desc }) => (
                  <div key={id} className="flex items-center justify-between gap-4 p-4 rounded-xl border border-border">
                    <div>
                      <p className="text-sm font-semibold text-foreground">{label}</p>
                      <p className="text-xs text-muted-foreground">{desc}</p>
                    </div>
                    <Toggle
                      checked={notificationPreferences[id]}
                      label={label}
                      onClick={() => handleNotificationPreferenceToggle(id)}
                    />
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {activeTab === 'security' && (
            <Card>
              <CardHeader>
                <CardTitle>Security</CardTitle>
                <CardDescription>Update your account password. Passwords must be at least 8 characters long and include an uppercase letter and a number.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <SettingsField
                  id="current-password"
                  label="Current Password"
                  error={passwordTouched.current ? passwordErrors.current : undefined}
                >
                  <Input
                    {...fieldAria('current-password', passwordTouched.current ? passwordErrors.current : undefined)}
                    id="current-password"
                    value={currentPassword}
                    onChange={(e) => { setCurrentPassword(e.target.value); setPasswordTouched((prev) => ({ ...prev, current: true })); }}
                    type="password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                  />
                </SettingsField>

                <SettingsField
                  id="new-password"
                  label="New Password"
                  error={passwordTouched.newPass ? passwordErrors.newPass : undefined}
                  hint="Must be at least 8 characters with 1 uppercase letter and 1 number"
                >
                  <Input
                    {...fieldAria('new-password', passwordTouched.newPass ? passwordErrors.newPass : undefined)}
                    id="new-password"
                    value={newPassword}
                    onChange={(e) => { setNewPassword(e.target.value); setPasswordTouched((prev) => ({ ...prev, newPass: true })); }}
                    type="password"
                    autoComplete="new-password"
                    placeholder="••••••••"
                  />
                </SettingsField>

                <SettingsField
                  id="confirm-password"
                  label="Confirm New Password"
                  error={passwordTouched.confirm ? passwordErrors.confirm : undefined}
                >
                  <Input
                    {...fieldAria('confirm-password', passwordTouched.confirm ? passwordErrors.confirm : undefined)}
                    id="confirm-password"
                    value={confirmNewPassword}
                    onChange={(e) => { setConfirmNewPassword(e.target.value); setPasswordTouched((prev) => ({ ...prev, confirm: true })); }}
                    type="password"
                    autoComplete="new-password"
                    placeholder="••••••••"
                  />
                </SettingsField>

                <Button
                  disabled={!isPasswordValid || isSubmitting}
                  className="w-full sm:w-auto"
                  onClick={handlePasswordChange}
                >
                  Update Password
                </Button>
                <div className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Active sessions</p>
                    <p className="text-xs text-muted-foreground">Review signed-in devices and revoke access.</p>
                  </div>
                  <Button variant="outline" onClick={() => router.push('/settings/sessions')}>
                    Manage sessions
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Create Key Modal */}
      <Dialog open={newKeyModal} onOpenChange={setNewKeyModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New API Key</DialogTitle>
            <DialogDescription>Assign a friendly label and choose access scopes.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="settings-key-name">Key Name</Label>
              <Input id="settings-key-name" placeholder="e.g. Mobile App Backend" value={newKeyName} onChange={(e) => setNewKeyName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="settings-key-scope">Access Scope</Label>
              <Select items={SCOPE_LABELS} value={newKeyScope} onValueChange={(val) => val && setNewKeyScope(val)}>
                <SelectTrigger id="settings-key-scope" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="read">{SCOPE_LABELS.read}</SelectItem>
                  <SelectItem value="write">{SCOPE_LABELS.write}</SelectItem>
                  <SelectItem value="admin">{SCOPE_LABELS.admin}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setNewKeyModal(false)}>Cancel</Button>
            <Button onClick={handleCreateApiKey}>Create Key</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <RevokeKeyDialog
        apiKey={pendingRevoke ? {
          name: pendingRevoke.name,
          environment: environmentFromPrefix(pendingRevoke.prefix),
        } : null}
        onCancel={() => setKeyToRevoke(null)}
        onConfirm={handleRevokeKey}
      />
    </div>
  );
}
