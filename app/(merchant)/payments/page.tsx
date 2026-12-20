"use client";

import { useState, memo, useMemo, useEffect } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { editPaymentLinkSchema, type EditPaymentLinkFormValues } from '@/lib/utils/validation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, Badge, Button, Input, Label } from '@/components/ui';
import { CopyAddress, EmptyState, ErrorDisplay, ExportMenu } from '@/components/shared';
import { PageHeader } from '@/components/shared/PageHeader';
import { QRCodeModal } from '@/components/payments/QRCode';
import { CurrencySelector } from '@/components/payments/CurrencySelector';
import { CardGridSkeleton } from '@/components/skeletons/CardGridSkeleton';
import { Plus, QrCode, Link2, Search, Edit3, Trash2, X, AlertTriangle, Calendar, ExternalLink, Tag } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui';
import { trimInput } from '@/lib/utils/sanitize';
import { useNotify } from '@/lib/hooks/useNotify';
import { API_URL } from '@/lib/config';
import { usePayments, type ApiPayment } from '@/lib/api/hooks';
import { apiClient } from '@/lib/api/axios';
import Link from 'next/link';
import { cn } from '@/lib/utils';

type PaymentLink = ApiPayment;

type StatusFilter = 'all' | 'active' | 'deactivated';

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'deactivated', label: 'Deactivated' },
];

const isDeactivated = (link: PaymentLink) => link.status === 'deactivated';

interface PaymentLinkPreviewProps {
  title: string;
  mode: 'single' | 'multi';
  amount?: string;
  currency: string;
  currencies?: string[];
  multiAmounts?: Record<string, string>;
  reference?: string;
  expiry?: string;
  redirectUrl?: string;
  previewPath?: string;
  testId: string;
}

function PaymentLinkPreview({
  title,
  mode,
  amount,
  currency,
  currencies = [],
  multiAmounts = {},
  reference,
  expiry,
  redirectUrl,
  previewPath = 'new-link',
  testId,
}: PaymentLinkPreviewProps) {
  const displayTitle = title.trim() || 'Untitled Payment Link';
  const parsedAmount = amount ? Number(amount) : NaN;
  const hasSingleAmount = Number.isFinite(parsedAmount) && parsedAmount > 0;
  const previewUrl = `${API_URL}/pay/${previewPath}`;

  return (
    <aside
      data-testid={testId}
      aria-label="Live payment link preview"
      className="flex flex-col justify-between gap-3 rounded-xl border border-border/60 bg-muted/30 p-4"
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Live Preview
          </span>
          <Badge variant="success">Active</Badge>
        </div>

        <div className="rounded-lg border border-border/60 bg-card p-3.5 shadow-sm space-y-2.5">
          <div className="flex items-start gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Link2 className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-foreground">{displayTitle}</p>
              {mode === 'single' ? (
                <p className="mt-0.5 text-xs font-medium tabular-nums text-foreground/85">
                  {hasSingleAmount ? `${amount} ${currency}` : `Open amount (${currency})`}
                </p>
              ) : (
                <div className="mt-1 flex flex-wrap gap-1">
                  {currencies.length > 0 ? (
                    currencies.map((code) => (
                      <Badge key={code} variant="secondary" className="text-[11px] tabular-nums">
                        {multiAmounts[code] ? `${multiAmounts[code]} ${code}` : code}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-xs text-muted-foreground">No currencies selected</span>
                  )}
                </div>
              )}
            </div>
          </div>

          {(reference || expiry || redirectUrl) && (
            <div className="space-y-1.5 border-t border-border/50 pt-2.5 text-[11px] text-muted-foreground">
              {reference && (
                <div className="flex items-center gap-1.5 truncate">
                  <Tag className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate font-mono">{reference}</span>
                </div>
              )}
              {expiry && (
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Expires {expiry}</span>
                </div>
              )}
              {redirectUrl && (
                <div className="flex items-center gap-1.5 truncate">
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{redirectUrl}</span>
                </div>
              )}
            </div>
          )}

          <div className="truncate rounded-md border border-border/50 bg-muted/50 px-2 py-1.5 font-mono text-[11px] text-muted-foreground">
            {previewUrl}
          </div>
        </div>
      </div>

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        Customers see this summary before completing payment on Stellar.
      </p>
    </aside>
  );
}

interface PaymentLinkCardProps {
  link: PaymentLink;
  onEdit: (link: PaymentLink) => void;
  onDelete: (link: PaymentLink) => void;
  onShowQr: (link: PaymentLink) => void;
}

const PaymentLinkCard = memo(function PaymentLinkCard({ link, onEdit, onDelete, onShowQr }: PaymentLinkCardProps) {
  const baseUrl = API_URL;
  const fullUrl = `${baseUrl}/pay/${link.id}`;
  const deactivated = isDeactivated(link);
  const createdAt = new Date(link.createdAt);

  return (
    <Card
      data-testid="payment-link-card"
      className="group flex h-full flex-col bg-card border-border/60 shadow-sm transition-[border-color,box-shadow] duration-150 hover:border-primary/40 hover:shadow-md focus-within:border-primary/50 motion-reduce:transition-none"
    >
      <CardHeader className="flex flex-row items-start justify-between gap-3 pb-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Link
              href={`/payments/${link.id}`}
              className="min-w-0 rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <CardTitle className="text-base font-semibold text-foreground line-clamp-1">{link.source ?? 'Payment Link'}</CardTitle>
            </Link>
            <Badge variant={deactivated ? 'neutral' : 'success'} className="shrink-0">
              {deactivated ? 'Deactivated' : 'Active'}
            </Badge>
          </div>
          <CardDescription className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-medium tabular-nums text-foreground/90">
              {link.amountUsdc ? `${link.amountUsdc} USDC` : 'Open amount'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Created {Number.isNaN(createdAt.getTime()) ? '—' : createdAt.toLocaleDateString()}
            </span>
          </CardDescription>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Edit link"
            className="min-h-[44px] min-w-[44px] text-muted-foreground hover:text-foreground"
            onClick={() => onEdit(link)}
          >
            <Edit3 className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Delete link"
            className="min-h-[44px] min-w-[44px] text-muted-foreground hover:text-destructive"
            onClick={() => onDelete(link)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="mt-auto">
        <div className="mt-4 flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <div
              className="truncate rounded-lg border border-border/60 bg-muted/50 px-2.5 py-2 font-mono text-xs text-muted-foreground"
              title={fullUrl}
            >
              {fullUrl}
            </div>
          </div>
          <div className="flex flex-shrink-0 items-center gap-2">
            <CopyAddress address={fullUrl} showIconOnly truncate={false} />
            <Button
              variant="outline"
              size="icon"
              aria-label="Show QR code"
              className="min-h-[44px] min-w-[44px] border-border/50 bg-background/50 text-muted-foreground hover:text-foreground"
              onClick={() => onShowQr(link)}
            >
              <QrCode className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
});

export default function PaymentsPage() {
  const { data: links, isLoading, error: fetchError, refetch } = usePayments();
  const { success: notifySuccess, info: notifyInfo, error: notifyError } = useNotify();

  // Filter & Search states
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [assetFilter, setAssetFilter] = useState('all');

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 6;

  // Dialog states
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingLink, setEditingLink] = useState<PaymentLink | null>(null);
  const [deletingLink, setDeletingLink] = useState<PaymentLink | null>(null);
  const [selectedQrLink, setSelectedQrLink] = useState<PaymentLink | null>(null);
  const [linksError, setLinksError] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  // Form states
  const [labelValue, setLabelValue] = useState('');
  const [amountValue, setAmountValue] = useState('');
  const [currencyValue, setCurrencyValue] = useState('USDC');
  const [currencyMode, setCurrencyMode] = useState<'single' | 'multi'>('single');
  const [selectedCurrencies, setSelectedCurrencies] = useState<string[]>(['USDC']);
  const [multiCurrencyAmounts, setMultiCurrencyAmounts] = useState<Record<string, string>>({});
  const [expiryValue, setExpiryValue] = useState('');
  const [redirectUrlValue, setRedirectUrlValue] = useState('');
  const [referenceValue, setReferenceValue] = useState('');
  const [labelError, setLabelError] = useState('');
  const [amountError, setAmountError] = useState('');
  const [currencyError, setCurrencyError] = useState('');
  const [redirectError, setRedirectError] = useState('');

  // Search + asset narrowing is applied first so the status pill counts
  // reflect what each pill would actually show.
  const searchedLinks = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return links.filter((link) => {
      const matchesSearch =
        !query ||
        (link.source ?? '').toLowerCase().includes(query) ||
        (link.id ?? '').toLowerCase().includes(query);

      const matchesAsset =
        assetFilter === 'all' ||
        (assetFilter === 'USDC' && link.amountUsdc > 0) ||
        (assetFilter === 'XLM' && !link.amountUsdc);

      return matchesSearch && matchesAsset;
    });
  }, [links, searchTerm, assetFilter]);

  const statusCounts = useMemo(() => {
    const deactivated = searchedLinks.filter(isDeactivated).length;
    return { all: searchedLinks.length, active: searchedLinks.length - deactivated, deactivated };
  }, [searchedLinks]);

  const filteredLinks = useMemo(
    () =>
      searchedLinks.filter(
        (link) =>
          statusFilter === 'all' ||
          (statusFilter === 'active' && !isDeactivated(link)) ||
          (statusFilter === 'deactivated' && isDeactivated(link)),
      ),
    [searchedLinks, statusFilter],
  );

  const hasSearch = searchTerm.trim() !== '';
  const hasActiveFilters = hasSearch || statusFilter !== 'all' || assetFilter !== 'all';

  // Any change to the result set sends the user back to the first page so a
  // narrowed list never lands on an out-of-range (empty) page.
  const updateSearch = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  };
  const updateStatusFilter = (value: StatusFilter) => {
    setStatusFilter(value);
    setCurrentPage(1);
  };
  const updateAssetFilter = (value: string) => {
    setAssetFilter(value);
    setCurrentPage(1);
  };

  const resetFilters = () => {
    setSearchTerm('');
    setStatusFilter('all');
    setAssetFilter('all');
    setCurrentPage(1);
  };

  const totalPages = Math.ceil(filteredLinks.length / pageSize) || 1;
  const paginatedLinks = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredLinks.slice(start, start + pageSize);
  }, [filteredLinks, currentPage, pageSize]);

  // Export the FULL filtered dataset — never just the current page — so the
  // downloaded CSV matches exactly what the search/status/asset filters show.
  const exportRows = useMemo(
    () =>
      filteredLinks.map((link) => [
        link.source,
        link.id,
        link.url ?? '',
        link.amountUsdc,
        link.status,
        link.createdAt,
      ]),
    [filteredLinks],
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const sanitizedLabel = trimInput(labelValue);
    let hasError = false;

    if (!sanitizedLabel) {
      setLabelError('Label is required');
      hasError = true;
    } else {
      setLabelError('');
    }

    if (currencyMode === 'single' && amountValue) {
      const parsed = Number(amountValue);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        setAmountError('Amount must be greater than 0');
        hasError = true;
      } else {
        setAmountError('');
      }
    } else {
      setAmountError('');
    }

    if (currencyMode === 'multi' && selectedCurrencies.length === 0) {
      setCurrencyError('Select at least one currency');
      hasError = true;
    } else {
      setCurrencyError('');
    }

    const trimmedRedirect = redirectUrlValue.trim();
    if (trimmedRedirect) {
      try {
        const parsedUrl = new URL(trimmedRedirect);
        if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
          setRedirectError('Enter a valid http:// or https:// URL');
          hasError = true;
        } else {
          setRedirectError('');
        }
      } catch {
        setRedirectError('Enter a valid http:// or https:// URL');
        hasError = true;
      }
    } else {
      setRedirectError('');
    }

    if (hasError) return;

    const payload: Record<string, unknown> = {
      label: sanitizedLabel,
      currency: currencyValue,
      mode: currencyMode,
      reference: referenceValue.trim() || undefined,
      expiry: expiryValue || undefined,
      redirectUrl: trimmedRedirect || undefined,
    };

    if (currencyMode === 'single') {
      payload.amount = amountValue ? parseFloat(amountValue) : undefined;
    } else {
      const amounts: Record<string, number> = {};
      for (const [code, val] of Object.entries(multiCurrencyAmounts)) {
        if (val) amounts[code] = parseFloat(val);
      }
      payload.amounts = Object.keys(amounts).length > 0 ? amounts : undefined;
      payload.currencies = selectedCurrencies;
    }

    setIsCreating(true);
    try {
      await apiClient.post('/api/payment-links', payload);
      notifySuccess('Payment link created successfully');
      setIsCreateOpen(false);
      resetForm();
      refetch();
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ??
        'Failed to create payment link';
      notifyError(message);
    } finally {
      setIsCreating(false);
    }
  };

  const {
    register: registerEdit,
    handleSubmit: handleEditSubmitForm,
    reset: resetEditForm,
    watch: watchEdit,
    formState: { errors: editErrors },
  } = useForm<EditPaymentLinkFormValues>({
    // The schema marks `currency` with a default, so its input type makes it
    // optional while the inferred form type requires it. Cast through unknown
    // so the resolver matches the form's output type.
    resolver: zodResolver(editPaymentLinkSchema) as unknown as Resolver<EditPaymentLinkFormValues>,
  });

  useEffect(() => {
    if (editingLink) {
      resetEditForm({
        label: editingLink.source ?? '',
        amount: editingLink.amountUsdc ? String(editingLink.amountUsdc) : '',
        currency: editingLink.amountUsdc ? 'USDC' : 'XLM',
        expiry: '',
        redirectUrl: '',
        reference: '',
      });
    }
  }, [editingLink, resetEditForm]);

  const editPreviewValues = watchEdit();

  const handleEditSubmit = () => {
    notifySuccess('Payment link updated successfully');
    setEditingLink(null);
  };

  const handleDeleteConfirm = () => {
    notifyInfo('Payment link deleted');
    setDeletingLink(null);
  };

  const resetForm = () => {
    setLabelValue('');
    setAmountValue('');
    setCurrencyValue('USDC');
    setCurrencyMode('single');
    setSelectedCurrencies(['USDC']);
    setMultiCurrencyAmounts({});
    setExpiryValue('');
    setRedirectUrlValue('');
    setReferenceValue('');
    setLabelError('');
    setAmountError('');
    setCurrencyError('');
    setRedirectError('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payment Links"
        description="Create and manage links to accept crypto payments."
        actions={
          <>
          <ExportMenu
            filename="payment-links"
            headers={['Title', 'Reference', 'URL', 'AmountUSDC', 'Status', 'CreatedAt']}
            rows={exportRows}
            className="w-full sm:w-auto"
          />
          <Dialog
            open={isCreateOpen}
            onOpenChange={(open) => {
              setIsCreateOpen(open);
              if (!open) resetForm();
            }}
          >
            <DialogTrigger render={
              <Button className="w-full sm:w-auto">
                <Plus className="w-4 h-4 mr-2" />
                New Payment Link
              </Button>
            } />
            <DialogContent className="sm:max-w-[740px] bg-card border-border/60 max-h-[88dvh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create Payment Link</DialogTitle>
                <DialogDescription>
                  Generate a reusable link or QR code to accept payments.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreate} noValidate className="space-y-5 py-2">
                <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1fr)_240px]">
                  <div className="space-y-5">
                    <section className="space-y-4 rounded-xl border border-border/50 bg-background/30 p-4">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Link Details
                      </h3>
                      <div className="space-y-1.5">
                        <Label htmlFor="label">Title / Label</Label>
                        <Input
                          id="label"
                          placeholder="e.g. Consulting Retainer"
                          autoFocus
                          aria-invalid={!!labelError}
                          className="bg-background/50 border-border/60"
                          value={labelValue}
                          onChange={(e) => {
                            setLabelValue(e.target.value);
                            if (labelError) setLabelError('');
                          }}
                        />
                        {labelError && (
                          <p role="alert" className="text-xs text-destructive mt-1">
                            {labelError}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label>Payment Mode</Label>
                        <div
                          role="tablist"
                          aria-label="Payment mode"
                          className="flex rounded-lg border border-border/60 bg-background/50 p-0.5"
                        >
                          <button
                            type="button"
                            role="tab"
                            aria-selected={currencyMode === 'single'}
                            className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                              currencyMode === 'single'
                                ? 'bg-primary text-primary-foreground shadow-sm'
                                : 'text-muted-foreground hover:text-foreground'
                            }`}
                            onClick={() => {
                              setCurrencyMode('single');
                              setCurrencyError('');
                            }}
                          >
                            Single Currency
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={currencyMode === 'multi'}
                            className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                              currencyMode === 'multi'
                                ? 'bg-primary text-primary-foreground shadow-sm'
                                : 'text-muted-foreground hover:text-foreground'
                            }`}
                            onClick={() => {
                              setCurrencyMode('multi');
                              setAmountError('');
                            }}
                          >
                            Multi-Currency
                          </button>
                        </div>
                      </div>

                      {currencyMode === 'single' ? (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div className="space-y-1.5">
                            <Label htmlFor="amount">Amount (Optional)</Label>
                            <Input
                              id="amount"
                              type="number"
                              min="0"
                              step="any"
                              placeholder="0.00"
                              aria-invalid={!!amountError}
                              className="bg-background/50 border-border/60"
                              value={amountValue}
                              onChange={(e) => {
                                setAmountValue(e.target.value);
                                if (amountError) setAmountError('');
                              }}
                            />
                            {amountError && (
                              <p role="alert" className="text-xs text-destructive mt-1">
                                {amountError}
                              </p>
                            )}
                          </div>
                          <div className="space-y-1.5">
                            <Label htmlFor="currency">Currency</Label>
                            <Select value={currencyValue} onValueChange={(val) => val && setCurrencyValue(val)}>
                              <SelectTrigger id="currency" className="bg-background/50 border-border/60">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="USDC">USDC</SelectItem>
                                <SelectItem value="XLM">XLM</SelectItem>
                                <SelectItem value="USDT">USDT</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <Label>Accepted Currencies</Label>
                          <CurrencySelector
                            selectedCurrencies={selectedCurrencies}
                            onSelectionChange={(next) => {
                              setSelectedCurrencies(next);
                              if (currencyError && next.length > 0) setCurrencyError('');
                            }}
                            mode="multi"
                            showRates
                          />
                          {currencyError && (
                            <p role="alert" className="text-xs text-destructive">
                              {currencyError}
                            </p>
                          )}
                          {selectedCurrencies.length > 0 && (
                            <div className="space-y-2 mt-3">
                              <Label>Default Amounts (Optional)</Label>
                              {selectedCurrencies.map((code) => (
                                <div key={code} className="flex items-center gap-2">
                                  <span className="text-sm font-medium w-14 shrink-0">{code}</span>
                                  <Input
                                    type="number"
                                    min="0"
                                    step="any"
                                    placeholder="0.00"
                                    className="bg-background/50 border-border/60"
                                    value={multiCurrencyAmounts[code] ?? ''}
                                    onChange={(e) =>
                                      setMultiCurrencyAmounts((prev) => ({ ...prev, [code]: e.target.value }))
                                    }
                                  />
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </section>

                    <section className="space-y-4 rounded-xl border border-border/50 bg-background/30 p-4">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Metadata &amp; Settings
                      </h3>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="reference">Internal Reference</Label>
                          <Input
                            id="reference"
                            placeholder="e.g. INV-2026-001"
                            className="bg-background/50 border-border/60"
                            value={referenceValue}
                            onChange={(e) => setReferenceValue(e.target.value)}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="expiry">Expiry Date</Label>
                          <Input
                            id="expiry"
                            type="date"
                            className="bg-background/50 border-border/60"
                            value={expiryValue}
                            onChange={(e) => setExpiryValue(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="redirect">Redirect URL (On success)</Label>
                        <Input
                          id="redirect"
                          type="url"
                          placeholder="https://yourstore.com/thank-you"
                          aria-invalid={!!redirectError}
                          className="bg-background/50 border-border/60"
                          value={redirectUrlValue}
                          onChange={(e) => {
                            setRedirectUrlValue(e.target.value);
                            if (redirectError) setRedirectError('');
                          }}
                        />
                        {redirectError && (
                          <p role="alert" className="text-xs text-destructive mt-1">
                            {redirectError}
                          </p>
                        )}
                      </div>
                    </section>
                  </div>

                  <PaymentLinkPreview
                    testId="create-link-preview"
                    title={labelValue}
                    mode={currencyMode}
                    amount={amountValue}
                    currency={currencyValue}
                    currencies={selectedCurrencies}
                    multiAmounts={multiCurrencyAmounts}
                    reference={referenceValue}
                    expiry={expiryValue}
                    redirectUrl={redirectUrlValue}
                  />
                </div>

                <DialogFooter className="border-t border-border/50 pt-4">
                  <Button type="button" variant="ghost" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={isCreating}>
                    {isCreating ? 'Creating...' : 'Create Link'}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          <Button
            variant="outline"
            className="w-full sm:w-auto"
            onClick={() => setLinksError(!linksError)}
          >
            {linksError ? "Reset API" : "Simulate Error"}
          </Button>
          </>
        }
      />

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-border/60 bg-card/60 p-3 shadow-sm lg:flex-row lg:items-center">
        <div className="relative w-full lg:max-w-sm lg:flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            aria-label="Search payment links"
            placeholder="Search payment links by title or reference..."
            value={searchTerm}
            onChange={(e) => updateSearch(e.target.value)}
            className="pl-9 pr-9 bg-background/50 border-border/60 transition-colors hover:border-border focus-visible:border-primary/60 [&::-webkit-search-cancel-button]:hidden"
          />
          {searchTerm && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => updateSearch('')}
              className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center lg:ml-auto lg:w-auto">
          <div
            role="group"
            aria-label="Filter by status"
            className="flex w-full gap-1 overflow-x-auto rounded-lg border border-border/60 bg-background/50 p-1 sm:w-auto"
          >
            {STATUS_FILTERS.map(({ value, label }) => {
              const selected = statusFilter === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => updateStatusFilter(value)}
                  className={cn(
                    'inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-none',
                    selected
                      ? 'border-primary/40 bg-primary/10 text-foreground shadow-sm'
                      : 'border-transparent text-muted-foreground hover:border-border hover:bg-muted/60 hover:text-foreground',
                  )}
                >
                  {label}
                  <span
                    className={cn(
                      'rounded-full px-1.5 text-[11px] tabular-nums',
                      selected ? 'bg-primary/20 text-foreground' : 'bg-muted text-muted-foreground',
                    )}
                  >
                    {statusCounts[value]}
                  </span>
                </button>
              );
            })}
          </div>

          <Select value={assetFilter} onValueChange={(val) => val && updateAssetFilter(val)}>
            <SelectTrigger aria-label="Filter by asset" className="w-full sm:w-[140px] bg-background/50 border-border/60 transition-colors hover:border-border">
              <SelectValue placeholder="Asset" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Assets</SelectItem>
              <SelectItem value="USDC">USDC</SelectItem>
              <SelectItem value="XLM">XLM</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {linksError || fetchError ? (
        <div className="py-12">
          <ErrorDisplay
            message={fetchError ?? 'Failed to load payment links'}
            onRetry={() => { setLinksError(false); refetch(); }}
          />
        </div>
      ) : isLoading ? (
        <CardGridSkeleton columns={3} cards={pageSize} />
      ) : paginatedLinks.length === 0 ? (
        <EmptyState
          variant="card"
          icon={hasActiveFilters ? Search : Link2}
          title={
            hasSearch
              ? 'No payment links match your search'
              : hasActiveFilters
                ? 'No payment links match your filters'
                : 'No payment links yet'
          }
          description={hasActiveFilters ? "Try adjusting or clearing your filters to see more results." : "Create your first payment link to start accepting crypto payments from customers."}
          action={{ label: 'New Payment Link', onClick: () => setIsCreateOpen(true) }}
          secondaryAction={hasActiveFilters ? { label: 'Reset filters', onClick: resetFilters } : undefined}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="payment-links-grid">
            {paginatedLinks.map((link) => (
              <PaymentLinkCard
                key={link.id}
                link={link}
                onEdit={setEditingLink}
                onDelete={setDeletingLink}
                onShowQr={setSelectedQrLink}
              />
            ))}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-4 border-t border-border/50">
              <p className="text-xs text-muted-foreground">
                Showing {((currentPage - 1) * pageSize) + 1}–{Math.min(currentPage * pageSize, filteredLinks.length)} of {filteredLinks.length} links
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(p => p - 1)}
                >
                  Previous
                </Button>
                <span className="text-xs font-semibold px-2">{currentPage} / {totalPages}</span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(p => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Edit Dialog */}
      <Dialog open={!!editingLink} onOpenChange={(open) => !open && setEditingLink(null)}>
        <DialogContent className="sm:max-w-[700px] bg-card border-border/60 max-h-[88dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Payment Link</DialogTitle>
            <DialogDescription>Update details for {editingLink?.source ?? 'Payment Link'}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditSubmitForm(handleEditSubmit)} noValidate className="space-y-5 py-2">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1fr)_230px]">
              <div className="space-y-4">
                <section className="space-y-3.5 rounded-xl border border-border/50 bg-background/30 p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Link Details
                  </h3>
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-title">Title / Label</Label>
                    <Input
                      id="edit-title"
                      aria-invalid={!!editErrors.label}
                      className="bg-background/50 border-border/60"
                      {...registerEdit('label')}
                    />
                    {editErrors.label && (
                      <p role="alert" className="text-xs text-destructive mt-1">{editErrors.label.message}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="edit-amount">Amount (Optional)</Label>
                      <Input
                        id="edit-amount"
                        type="number"
                        min="0"
                        step="any"
                        placeholder="0.00"
                        aria-invalid={!!editErrors.amount}
                        className="bg-background/50 border-border/60"
                        {...registerEdit('amount')}
                      />
                      {editErrors.amount && (
                        <p role="alert" className="text-xs text-destructive mt-1">{editErrors.amount.message}</p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="edit-currency">Currency</Label>
                      <select
                        id="edit-currency"
                        className="flex h-10 w-full rounded-md border border-border/60 bg-background/50 px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                        {...registerEdit('currency')}
                      >
                        <option value="USDC">USDC</option>
                        <option value="XLM">XLM</option>
                        <option value="USDT">USDT</option>
                      </select>
                    </div>
                  </div>
                </section>

                <section className="space-y-3.5 rounded-xl border border-border/50 bg-background/30 p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Metadata &amp; Settings
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="edit-reference">Internal Reference</Label>
                      <Input
                        id="edit-reference"
                        placeholder="e.g. INV-2026-001"
                        className="bg-background/50 border-border/60"
                        {...registerEdit('reference')}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="edit-expiry">Expiry Date</Label>
                      <Input
                        id="edit-expiry"
                        type="date"
                        className="bg-background/50 border-border/60"
                        {...registerEdit('expiry')}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="edit-redirect">Redirect URL (On success)</Label>
                    <Input
                      id="edit-redirect"
                      type="url"
                      placeholder="https://yourstore.com/thank-you"
                      aria-invalid={!!editErrors.redirectUrl}
                      className="bg-background/50 border-border/60"
                      {...registerEdit('redirectUrl')}
                    />
                    {editErrors.redirectUrl && (
                      <p role="alert" className="text-xs text-destructive mt-1">{editErrors.redirectUrl.message}</p>
                    )}
                  </div>
                </section>
              </div>

              <PaymentLinkPreview
                testId="edit-link-preview"
                title={editPreviewValues.label ?? editingLink?.source ?? ''}
                mode="single"
                amount={editPreviewValues.amount ? String(editPreviewValues.amount) : ''}
                currency={editPreviewValues.currency ?? 'USDC'}
                reference={editPreviewValues.reference}
                expiry={editPreviewValues.expiry}
                redirectUrl={editPreviewValues.redirectUrl}
                previewPath={editingLink?.id ?? 'link'}
              />
            </div>

            <DialogFooter className="border-t border-border/50 pt-4">
              <Button type="button" variant="ghost" onClick={() => setEditingLink(null)}>Cancel</Button>
              <Button type="submit">Save Changes</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deletingLink} onOpenChange={(open) => !open && setDeletingLink(null)}>
        <DialogContent className="sm:max-w-[440px] bg-card border-destructive/30">
          <DialogHeader>
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive border border-destructive/20">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-1 text-left">
                <DialogTitle className="text-destructive">Delete Payment Link</DialogTitle>
                <DialogDescription>
                  Are you sure you want to delete &quot;{deletingLink?.source ?? 'Payment Link'}&quot;? Customers will no longer be able to make payments through this link.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          {deletingLink && (
            <div
              data-testid="delete-link-summary"
              className="rounded-lg border border-border/60 bg-muted/40 p-3 text-xs space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground truncate">
                  {deletingLink.source ?? 'Payment Link'}
                </span>
                <span className="shrink-0 font-medium tabular-nums text-muted-foreground">
                  {deletingLink.amountUsdc ? `${deletingLink.amountUsdc} USDC` : 'Open amount'}
                </span>
              </div>
              <p className="truncate font-mono text-[11px] text-muted-foreground">
                {`${API_URL}/pay/${deletingLink.id}`}
              </p>
            </div>
          )}
          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setDeletingLink(null)}>Cancel</Button>
            <Button type="button" variant="destructive" onClick={handleDeleteConfirm}>
              <Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* QR Code Dialog */}
      {selectedQrLink && (
        <QRCodeModal
          open={!!selectedQrLink}
          onOpenChange={(open) => {
            if (!open) setSelectedQrLink(null);
          }}
          value={`${API_URL}/pay/${selectedQrLink.id}`}
          title={selectedQrLink.source ?? 'Payment Link'}
          subtitle={
            isDeactivated(selectedQrLink)
              ? 'This payment link is currently deactivated'
              : 'Scan with any smartphone or Stellar wallet to pay'
          }
          amountUsdc={selectedQrLink.amountUsdc}
        />
      )}
    </div>
  );
}
