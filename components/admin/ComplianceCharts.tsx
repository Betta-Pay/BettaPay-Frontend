'use client';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartFrame } from '@/components/charts/ChartFrame';

export interface FailedLogin { id: string; ip: string; merchantId?: string | null; createdAt: string }

const TOP_IPS = 20;
const AXIS = { stroke: 'var(--border)', tick: { fill: 'var(--muted-foreground)', fontSize: 11 }, tickLine: false } as const;
const MARGIN = { top: 8, right: 12, bottom: 0, left: -16 };

export default function ComplianceCharts({ events }: { events: FailedLogin[] }) {
  const days = new Map<string, number>();
  const ips = new Map<string, number>();
  for (const event of events) {
    const date = event.createdAt.slice(0, 10);
    days.set(date, (days.get(date) || 0) + 1);
    ips.set(event.ip, (ips.get(event.ip) || 0) + 1);
  }
  const trend = [...days].sort(([a], [b]) => a.localeCompare(b)).map(([date, count]) => ({ date, count }));
  const perIp = [...ips].sort((a, b) => b[1] - a[1]).slice(0, TOP_IPS).map(([ip, count]) => ({ ip, count }));
  const empty = {
    isEmpty: !events.length,
    emptyTitle: 'No failed login events',
    emptyDescription: 'No failed login events in this window.',
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartFrame
        ariaLabel="Failed logins over time"
        title="Failed logins by day"
        description="Grouped by UTC day"
        height={240}
        tableData={{
          columns: [{ key: 'date', label: 'Date (UTC)' }, { key: 'count', label: 'Failed logins', align: 'right' }],
          rows: trend,
        }}
        {...empty}
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={trend} margin={MARGIN} accessibilityLayer>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis dataKey="date" {...AXIS} />
            <YAxis allowDecimals={false} {...AXIS} />
            <Tooltip />
            <Line dataKey="count" name="Failed logins" stroke="var(--chart-5)" strokeWidth={2} dot={{ r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </ChartFrame>
      <ChartFrame
        ariaLabel="Failed logins per IP"
        title="Failed logins by IP"
        description={`Top ${TOP_IPS} addresses by event count`}
        height={240}
        tableData={{
          columns: [{ key: 'ip', label: 'IP address' }, { key: 'count', label: 'Failed logins', align: 'right' }],
          rows: perIp,
        }}
        {...empty}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={perIp} margin={MARGIN} accessibilityLayer>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis dataKey="ip" {...AXIS} />
            <YAxis allowDecimals={false} {...AXIS} />
            <Tooltip cursor={{ fill: 'var(--muted)' }} />
            <Bar dataKey="count" name="Failed logins" fill="var(--chart-2)" radius={[4, 4, 0, 0]} maxBarSize={40} />
          </BarChart>
        </ResponsiveContainer>
      </ChartFrame>
    </div>
  );
}
