"use client";

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { useTheme } from 'next-themes';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from 'recharts';
import { ChartFrame } from '@/components/charts/ChartFrame';
import { ErrorDisplay } from '@/components/shared';
import { formatNumber } from '@/lib/utils/format';

interface ChartDataItem {
  name: string;
  volume: number;
  fee: number;
}

export default function PlatformVolumeChart({ height = 300 }: { height?: number }) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const { data, isLoading, isError, refetch } = useQuery<ChartDataItem[]>({
    queryKey: ['platform-volume'],
    queryFn: async () => {
      const response = await axios.get<ChartDataItem[]>('/api/platform-volume');
      return response.data;
    },
  });

  if (isError) {
    return (
      <div
        className="w-full flex items-center justify-center"
        style={{ height, minHeight: height }}
        role="alert"
      >
        <ErrorDisplay
          message="Failed to load platform volume data."
          onRetry={() => { void refetch(); }}
        />
      </div>
    );
  }

  const series = data ?? [];
  const isEmpty = !isLoading && series.length === 0;

  return (
    <ChartFrame
      ariaLabel="Platform volume and fees chart"
      height={height}
      isLoading={isLoading}
      isEmpty={isEmpty}
      emptyTitle="No platform volume yet"
      emptyDescription="Volume and fee totals will appear here once settlements are processed."
    >
      <table className="sr-only" aria-label="Platform volume and fees data table">
        <caption>Platform volume and fee breakdown</caption>
        <thead>
          <tr>
            <th scope="col">Period</th>
            <th scope="col">Volume (USD)</th>
            <th scope="col">Fee (USD)</th>
          </tr>
        </thead>
        <tbody>
          {series.map((row, index) => (
            <tr key={index}>
              <td>{row.name}</td>
              <td>${formatNumber(row.volume, undefined, { maximumFractionDigits: 0 })}</td>
              <td>${formatNumber(row.fee, undefined, { maximumFractionDigits: 0 })}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
        <BarChart data={series} accessibilityLayer margin={{ top: 8, right: 8, left: -8, bottom: 0 }} barGap={6}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" opacity={0.6} />
          <XAxis
            dataKey="name"
            stroke="var(--muted-foreground)"
            fontSize={12}
            tickLine={false}
            axisLine={false}
            aria-label="Time Period"
          />
          <YAxis
            yAxisId="left"
            stroke="var(--muted-foreground)"
            fontSize={12}
            tickLine={false}
            axisLine={false}
            tickFormatter={(value) => `$${formatNumber(Number(value) / 1000, undefined, { maximumFractionDigits: 1 })}k`}
            aria-label="Amount in USD"
            width={44}
          />
          <Tooltip
            formatter={(value, name) => [
              `$${formatNumber(Number(value ?? 0), undefined, { maximumFractionDigits: 2 })}`,
              String(name ?? ''),
            ]}
            contentStyle={{
              backgroundColor: 'var(--popover)',
              borderColor: 'var(--border)',
              color: 'var(--popover-foreground)',
              borderRadius: '0.625rem',
              boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
            }}
            cursor={{ fill: 'color-mix(in srgb, var(--primary) 8%, transparent)' }}
          />
          <Legend
            verticalAlign="top"
            align="right"
            iconType="circle"
            wrapperStyle={{ paddingBottom: '10px', fontSize: '12px', color: 'var(--muted-foreground)' }}
          />
          <Bar
            yAxisId="left"
            dataKey="volume"
            name="Transaction Volume"
            fill={isDark ? 'color-mix(in srgb, var(--muted-foreground) 35%, transparent)' : 'color-mix(in srgb, var(--foreground) 12%, transparent)'}
            radius={[6, 6, 0, 0]}
            maxBarSize={28}
          />
          <Bar
            yAxisId="left"
            dataKey="fee"
            name="Platform Fee"
            fill="var(--primary)"
            radius={[6, 6, 0, 0]}
            maxBarSize={28}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
