'use client';
import { useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { Tabs } from '@base-ui/react/tabs';
import { AlertCircle, Search } from 'lucide-react';
import { useAdminPolling } from '@/lib/hooks/useAdminPolling';
import { useRateLimitStore } from '@/lib/store/rateLimitStore';
import { useRateLimitCountdown } from '@/lib/hooks/useRateLimitCountdown';
import { useNow } from '@/lib/hooks/useNow';
import { AdminAccess, AdminState } from '@/components/admin/AdminAccess';
import { ExportMenu, PageHeader } from '@/components/shared';
import { TableSkeleton } from '@/components/skeletons/TableSkeleton';
import {
  Alert, AlertDescription, Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label,
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Skeleton,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow, type BadgeProps,
} from '@/components/ui';
import { formatDate } from '@/lib/utils/format';
import type { FailedLogin } from '@/components/admin/ComplianceCharts';

const ComplianceCharts = dynamic(() => import('@/components/admin/ComplianceCharts'), {
  ssr: false,
  loading: () => (
    <div role="status" aria-label="Loading charts" className="grid gap-4 lg:grid-cols-2">
      <Skeleton className="h-80 rounded-xl" />
      <Skeleton className="h-80 rounded-xl" />
    </div>
  ),
});

interface IpScore { ip: string; score: number; failedAttempts: number; retryAfterUntil: string | null }
interface Risk { merchantId: string; businessName: string; failedAuthCount: number; chargebackRate: number | null; failureRate: number; flags: string[] }
interface Suspension { id: string; merchantId: string; action: string; createdAt: string; note: string | null }
interface WebhookFailure { merchantId: string; failed: number; total: number; failureRate: number }
interface Incident { id: string; merchantId: string | null; type: string; severity: string; status: string; createdAt: string; summary: string }
interface Rows<T> { data: T[]; windowStart?: string; windowEnd?: string; truncated?: boolean }
type BadgeVariant = NonNullable<BadgeProps['variant']>;

const ALL = 'all';
const NO_ROWS: never[] = [];
const SEVERITY_VARIANT: Record<string, BadgeVariant> = { critical: 'error', high: 'warning', medium: 'info', low: 'neutral' };
const SEVERITY_ORDER = Object.keys(SEVERITY_VARIANT);
const INCIDENT_STATUS_VARIANT: Record<string, BadgeVariant> = {
  open: 'warning', investigating: 'progress', in_progress: 'progress', resolved: 'success', closed: 'neutral',
};
const severityRank = (value: string) => {
  const rank = SEVERITY_ORDER.indexOf(value.toLowerCase());
  return rank === -1 ? SEVERITY_ORDER.length : rank;
};
/** Window bounds in UTC, matching the charts' day grouping. */
const formatBound = (value: string | undefined, name: string) => {
  if (!value) return `${name} not supplied`;
  if (Number.isNaN(Date.parse(value))) return value;
  return `${formatDate(value, undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })} UTC`;
};
const merchantHref = (id: string) => `/merchants?merchantId=${encodeURIComponent(id)}`;

function MerchantLink({ id, children }: { id: string; children?: ReactNode }) {
  return (
    <Link className="font-medium text-foreground underline decoration-primary underline-offset-4 hover:decoration-2" href={merchantHref(id)}>
      {children ?? id}
    </Link>
  );
}

interface Column<T> { header: string; numeric?: boolean; className?: string; cell: (row: T) => ReactNode }

function DataTable<T>({ label, columns, rows, rowKey }: {
  label: string; columns: Column<T>[]; rows: T[]; rowKey: (row: T) => string;
}) {
  if (!rows.length) return null;
  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <Table aria-label={label}>
        <TableHeader>
          <TableRow>{columns.map(c => <TableHead key={c.header} scope="col" numeric={c.numeric}>{c.header}</TableHead>)}</TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(row => (
            <TableRow key={rowKey(row)}>
              {columns.map(c => <TableCell key={c.header} numeric={c.numeric} className={c.className}>{c.cell(row)}</TableCell>)}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

const RISK_COLUMNS: Column<Risk>[] = [
  { header: 'Merchant', cell: r => <MerchantLink id={r.merchantId}>{r.businessName}</MerchantLink> },
  { header: 'Failed auths', numeric: true, cell: r => r.failedAuthCount },
  { header: 'Chargebacks', numeric: true, cell: r => (r.chargebackRate == null ? 'Unavailable' : `${r.chargebackRate}%`) },
  { header: 'Failure rate', numeric: true, cell: r => `${r.failureRate}%` },
  {
    header: 'Flags',
    cell: r => (r.flags.length
      ? <div className="flex flex-wrap gap-1">{r.flags.map(flag => <Badge key={flag} variant="warning">{flag}</Badge>)}</div>
      : <span className="text-muted-foreground">None</span>),
  },
];

const SUSPENSION_COLUMNS: Column<Suspension>[] = [
  { header: 'Merchant and audit log', cell: s => <MerchantLink id={s.merchantId} /> },
  { header: 'Action', cell: s => <Badge variant="neutral">{s.action}</Badge> },
  { header: 'Date', cell: s => formatDate(s.createdAt) },
  { header: 'Note', className: 'min-w-64 whitespace-normal', cell: s => s.note || '—' },
];

const WEBHOOK_COLUMNS: Column<WebhookFailure>[] = [
  { header: 'Merchant', cell: w => <MerchantLink id={w.merchantId} /> },
  { header: 'Failed', numeric: true, cell: w => w.failed },
  { header: 'Total', numeric: true, cell: w => w.total },
  { header: 'Failure rate', numeric: true, cell: w => `${w.failureRate}%` },
];

const INCIDENT_COLUMNS: Column<Incident>[] = [
  { header: 'Incident', className: 'font-mono text-xs', cell: i => i.id },
  { header: 'Merchant', cell: i => (i.merchantId ? <MerchantLink id={i.merchantId} /> : '—') },
  { header: 'Type', cell: i => i.type },
  { header: 'Severity', cell: i => <Badge variant={SEVERITY_VARIANT[i.severity.toLowerCase()] ?? 'neutral'}>{i.severity}</Badge> },
  { header: 'Status', cell: i => <Badge variant={INCIDENT_STATUS_VARIANT[i.status.toLowerCase()] ?? 'neutral'}>{i.status}</Badge> },
  { header: 'Date', cell: i => formatDate(i.createdAt) },
  { header: 'Summary', className: 'min-w-64 whitespace-normal', cell: i => i.summary },
];

/** Owns the one-second clock, so countdowns do not re-render the whole page. */
function IpReputationTable({ rows }: { rows: IpScore[] }) {
  const now = useNow(1000);
  useRateLimitCountdown();
  const limitedUntil = useRateLimitStore(s => s.rateLimitedUntil);
  const limitedEndpoint = useRateLimitStore(s => s.endpoint);
  const limited = limitedUntil > now && (!limitedEndpoint || limitedEndpoint.includes('ip-score'));
  const columns: Column<IpScore>[] = [
    { header: 'IP', className: 'font-mono text-xs', cell: r => r.ip },
    { header: 'Score', numeric: true, cell: r => r.score },
    { header: 'Failed attempts', numeric: true, cell: r => r.failedAttempts },
    {
      header: 'Retry-After window',
      cell: r => {
        const until = r.retryAfterUntil ? Date.parse(r.retryAfterUntil) : 0;
        return until > now
          ? <Badge variant="warning">{Math.ceil((until - now) / 1000)}s · until {formatDate(until)}</Badge>
          : <span className="text-muted-foreground">No active window</span>;
      },
    },
  ];
  return (
    <>
      {limited && (
        <Alert variant="warning">
          <AlertDescription>IP-score service Retry-After: {Math.ceil((limitedUntil - now) / 1000)}s remaining.</AlertDescription>
        </Alert>
      )}
      <DataTable label="IP reputation" columns={columns} rows={rows} rowKey={r => r.ip} />
    </>
  );
}

function FilterSelect({ id, label, value, options, onChange }: {
  id: string; label: string; value: string; options: string[]; onChange: (value: string) => void;
}) {
  const items = [{ value: ALL, label: 'All' }, ...options.map(option => ({ value: option, label: option }))];
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select items={items} value={value} onValueChange={next => next && onChange(next)}>
        <SelectTrigger id={id} className="w-full sm:w-40"><SelectValue /></SelectTrigger>
        <SelectContent>
          {items.map(item => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

interface TabConfig {
  id: string;
  title: string;
  description: string;
  query: { isLoading: boolean; error: unknown; refetch: () => unknown; data?: Rows<unknown> };
  /** Every cell exported for the rows currently shown. */
  exportHeaders: string[];
  exportRows: unknown[][];
  content: ReactNode;
}

export default function CompliancePage() {
  const [tab, setTab] = useState('incidents');
  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const scores = useAdminPolling<Rows<IpScore>>(['admin', 'compliance', 'ip-score'], '/api/admin/auth/ip-score');
  const failed = useAdminPolling<Rows<FailedLogin>>(['admin', 'compliance', 'failed-logins'], '/api/admin/compliance/failed-logins');
  const suspensions = useAdminPolling<Rows<Suspension>>(['admin', 'compliance', 'suspensions'], '/api/admin/compliance/suspensions');
  const webhooks = useAdminPolling<Rows<WebhookFailure>>(['admin', 'compliance', 'webhook-failures'], '/api/admin/compliance/webhook-failures');
  const risks = useAdminPolling<Rows<Risk>>(['admin', 'compliance', 'risk-queue'], '/api/admin/compliance/risk-queue');
  const incidents = useAdminPolling<Rows<Incident>>(['admin', 'compliance', 'incidents'], '/api/admin/compliance/incidents');

  const allIncidents = incidents.data?.data ?? NO_ROWS;
  const severities = useMemo(
    () => [...new Set(allIncidents.map(i => i.severity))].sort((a, b) => severityRank(a) - severityRank(b)),
    [allIncidents],
  );
  const statuses = useMemo(() => [...new Set(allIncidents.map(i => i.status))].sort(), [allIncidents]);

  const tabs = useMemo<TabConfig[]>(() => {
    const term = search.trim().toLowerCase();
    const matches = (...values: unknown[]) => !term || values.some(v => v != null && String(v).toLowerCase().includes(term));
    const incidentRows = allIncidents.filter(i =>
      (severity === ALL || i.severity === severity) && (status === ALL || i.status === status)
      && matches(i.id, i.merchantId, i.type, i.summary));
    const riskRows = (risks.data?.data ?? []).filter(r => matches(r.merchantId, r.businessName, ...r.flags));
    const scoreRows = (scores.data?.data ?? []).filter(r => matches(r.ip));
    const failedRows = (failed.data?.data ?? []).filter(e => matches(e.id, e.ip, e.merchantId));
    const suspensionRows = (suspensions.data?.data ?? []).filter(s => matches(s.id, s.merchantId, s.action, s.note));
    const webhookRows = (webhooks.data?.data ?? []).filter(w => matches(w.merchantId));
    return [
      {
        id: 'incidents', title: 'Incidents', description: 'Reported incidents across all merchants.', query: incidents,
        exportHeaders: ['id', 'merchantId', 'type', 'severity', 'status', 'createdAt', 'summary'],
        exportRows: incidentRows.map(i => [i.id, i.merchantId, i.type, i.severity, i.status, i.createdAt, i.summary]),
        content: <DataTable label="Incidents" columns={INCIDENT_COLUMNS} rows={incidentRows} rowKey={i => i.id} />,
      },
      {
        id: 'risk-queue', title: 'Merchant risk queue', description: 'Merchants flagged for review by backend risk policy.', query: risks,
        exportHeaders: ['merchantId', 'businessName', 'failedAuthCount', 'chargebackRate', 'failureRate', 'flags'],
        exportRows: riskRows.map(r => [r.merchantId, r.businessName, r.failedAuthCount, r.chargebackRate, r.failureRate, r.flags.join(', ')]),
        content: <DataTable label="Merchant risk queue" columns={RISK_COLUMNS} rows={riskRows} rowKey={r => r.merchantId} />,
      },
      {
        id: 'ip-reputation', title: 'IP reputation', description: 'Authentication risk scores and active lockout windows.', query: scores,
        exportHeaders: ['ip', 'score', 'failedAttempts', 'retryAfterUntil'],
        exportRows: scoreRows.map(r => [r.ip, r.score, r.failedAttempts, r.retryAfterUntil]),
        content: <IpReputationTable rows={scoreRows} />,
      },
      {
        id: 'failed-logins', title: 'Authentication failures',
        description: `Reporting window: ${formatBound(failed.data?.windowStart, 'start')} – ${formatBound(failed.data?.windowEnd, 'end')}`,
        query: failed,
        exportHeaders: ['id', 'ip', 'merchantId', 'createdAt'],
        exportRows: failedRows.map(e => [e.id, e.ip, e.merchantId, e.createdAt]),
        content: failedRows.length ? <ComplianceCharts events={failedRows} /> : null,
      },
      {
        id: 'suspensions', title: 'Suspension history', description: 'Suspension actions, linked to each merchant’s audit log.', query: suspensions,
        exportHeaders: ['id', 'merchantId', 'action', 'createdAt', 'note'],
        exportRows: suspensionRows.map(s => [s.id, s.merchantId, s.action, s.createdAt, s.note]),
        content: <DataTable label="Suspension history" columns={SUSPENSION_COLUMNS} rows={suspensionRows} rowKey={s => s.id} />,
      },
      {
        id: 'webhook-failures', title: 'Webhook failure rates', description: 'Failed deliveries as a share of all deliveries.', query: webhooks,
        exportHeaders: ['merchantId', 'failed', 'total', 'failureRate'],
        exportRows: webhookRows.map(w => [w.merchantId, w.failed, w.total, w.failureRate]),
        content: <DataTable label="Webhook failure rates" columns={WEBHOOK_COLUMNS} rows={webhookRows} rowKey={w => w.merchantId} />,
      },
    ];
  }, [allIncidents, search, severity, status, incidents, risks, scores, failed, suspensions, webhooks]);

  const incidentFilters = tab === 'incidents' && (severity !== ALL || status !== ALL);
  const filtered = Boolean(search.trim()) || incidentFilters;
  const active = tabs.find(t => t.id === tab) ?? tabs[0];
  function clearFilters() { setSearch(''); setSeverity(ALL); setStatus(ALL); }

  return (
    <AdminAccess>
      <div className="space-y-8">
        <PageHeader
          eyebrow="Risk & trust"
          title="Compliance"
          description="Incidents, merchant risk, authentication failures and suspension history."
          actions={
            <ExportMenu
              key={active.id}
              filename={`compliance-${active.id}`}
              headers={active.exportHeaders}
              rows={active.exportRows}
              label={`Export ${active.exportRows.length} visible`}
              disabled={!active.exportRows.length || active.query.isLoading || !!active.query.error}
              disabledReason={active.query.error ? 'This data could not be loaded' : 'No visible rows to export'}
            />
          }
        />

        <Tabs.Root value={tab} onValueChange={value => setTab(String(value))} className="space-y-4">
          <Tabs.List
            aria-label="Compliance sections"
            className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-muted/60 p-1"
          >
            {tabs.map(t => (
              <Tabs.Tab
                key={t.id}
                value={t.id}
                className="inline-flex min-h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring data-[active]:bg-card data-[active]:font-semibold data-[active]:text-foreground data-[active]:shadow-xs"
              >
                {t.title}
                {t.query.error ? (
                  <>
                    <AlertCircle className="size-3.5 text-status-down" aria-hidden="true" />
                    <span className="sr-only">(failed to load)</span>
                  </>
                ) : t.query.data ? (
                  <span className="tabular-nums text-muted-foreground">{t.exportRows.length}</span>
                ) : null}
              </Tabs.Tab>
            ))}
          </Tabs.List>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
            <div className="w-full space-y-1.5 sm:w-72">
              <Label htmlFor="compliance-search">Search</Label>
              <Input
                id="compliance-search"
                type="search"
                leadingIcon={<Search />}
                placeholder="Merchant, IP, summary…"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            {tab === 'incidents' && (
              <>
                <FilterSelect id="compliance-severity" label="Severity" value={severity} options={severities} onChange={setSeverity} />
                <FilterSelect id="compliance-status" label="Status" value={status} options={statuses} onChange={setStatus} />
              </>
            )}
            {filtered && <Button variant="ghost" onClick={clearFilters}>Clear filters</Button>}
          </div>

          {tabs.map(t => (
            <Tabs.Panel key={t.id} value={t.id} className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Card>
                <CardHeader>
                  <CardTitle>{t.title}</CardTitle>
                  <CardDescription>{t.description}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <AdminState
                    loading={t.query.isLoading}
                    error={t.query.error}
                    empty={!t.exportRows.length}
                    retry={() => void t.query.refetch()}
                    loadingFallback={<TableSkeleton rows={5} columns={t.exportHeaders.length} />}
                    emptyTitle={filtered ? 'No records match these filters.' : 'No records in this window.'}
                  />
                  {t.query.data?.truncated && (
                    <Alert variant="warning">
                      <AlertDescription>
                        The backend returned a partial reporting window. Exports include only the rows shown here.
                      </AlertDescription>
                    </Alert>
                  )}
                  {t.content}
                </CardContent>
              </Card>
            </Tabs.Panel>
          ))}
        </Tabs.Root>
      </div>
    </AdminAccess>
  );
}
