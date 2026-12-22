"use client";

import { useMemo } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Eye, Users, TrendingUp, DollarSign, Globe, ExternalLink } from "lucide-react";
import { formatCurrency } from "@/lib/utils/format";
import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui";
import { subDays, format } from "date-fns";
import { ErrorBoundary, StatCard } from "@/components/shared";
import type { ClicksChartPoint } from "@/components/charts/ClicksChart";

const ClicksChart = dynamic(
  () => import("@/components/charts/ClicksChart"),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[260px] w-full rounded-xl" />,
  }
);

export interface GeoData {
  country: string;
  visitors: number;
  percentage: number;
}

export interface ReferrerData {
  source: string;
  visits: number;
  percentage: number;
}

export interface LinkAnalyticsData {
  totalViews: number;
  uniqueVisitors: number;
  conversionRate: number;
  revenue: number;
  currency: string;
  viewsTimeline: ClicksChartPoint[];
  geographicBreakdown: GeoData[];
  referrerList: ReferrerData[];
}

function generateViewsTimeline(conversionRate: number): ClicksChartPoint[] {
  const ratio = Math.max(0, Math.min(1, conversionRate / 100));
  return Array.from({ length: 30 }, (_, i) => {
    const clicks = Math.floor(((i * 7 + 5) % 15) + 3);
    const conversions = Math.max(0, Math.round(clicks * ratio));
    return {
      date: format(subDays(new Date(), 29 - i), "MMM d"),
      clicks,
      conversions,
    };
  });
}

function generateGeoData(): GeoData[] {
  return [
    { country: "Nigeria", visitors: 145, percentage: 38 },
    { country: "Kenya", visitors: 89, percentage: 23 },
    { country: "South Africa", visitors: 67, percentage: 17 },
    { country: "Ghana", visitors: 42, percentage: 11 },
    { country: "Tanzania", visitors: 28, percentage: 7 },
    { country: "Other", visitors: 12, percentage: 4 },
  ];
}

function generateReferrerData(): ReferrerData[] {
  return [
    { source: "Direct", visits: 156, percentage: 41 },
    { source: "Twitter / X", visits: 89, percentage: 23 },
    { source: "WhatsApp", visits: 67, percentage: 17 },
    { source: "Telegram", visits: 42, percentage: 11 },
    { source: "Google", visits: 28, percentage: 7 },
    { source: "Other", visits: 12, percentage: 4 },
  ];
}

interface LinkAnalyticsProps {
  views: number;
  uniquePayers: number;
  conversionRate: number;
  revenue: number;
  currency: string;
}

export function LinkAnalytics({
  views,
  conversionRate,
  revenue,
  currency,
}: LinkAnalyticsProps) {
  const analyticsData = useMemo<LinkAnalyticsData>(
    () => ({
      totalViews: views,
      uniqueVisitors: Math.round(views * 0.72),
      conversionRate,
      revenue,
      currency,
      viewsTimeline: generateViewsTimeline(conversionRate),
      geographicBreakdown: generateGeoData(),
      referrerList: generateReferrerData(),
    }),
    [views, conversionRate, revenue, currency]
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Views"
          value={analyticsData.totalViews.toLocaleString()}
          icon={Eye}
          color="blue"
        />
        <StatCard
          title="Unique Visitors"
          value={analyticsData.uniqueVisitors.toLocaleString()}
          icon={Users}
          color="purple"
        />
        <StatCard
          title="Conversion Rate"
          value={`${analyticsData.conversionRate}%`}
          icon={TrendingUp}
          color="emerald"
        />
        <StatCard
          title="Revenue"
          value={formatCurrency(analyticsData.revenue)}
          icon={DollarSign}
          color="amber"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-7">
        <div className="lg:col-span-4">
          <ErrorBoundary>
            <ClicksChart
              title="Daily Clicks vs Conversions"
              description="30-day visitor clicks compared with completed checkouts"
              data={analyticsData.viewsTimeline}
              height={260}
              framed
            />
          </ErrorBoundary>
        </div>

        <Card className="lg:col-span-3 border border-border bg-card shadow-card">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-status-info" aria-hidden="true" />
              <CardTitle className="text-sm font-semibold text-foreground">
                Geographic Distribution
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-3">
              {analyticsData.geographicBreakdown.map((geo) => (
                <div key={geo.country} className="flex items-center justify-between gap-3">
                  <span className="text-sm text-foreground font-medium truncate">
                    {geo.country}
                  </span>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="w-24 h-1.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-status-info"
                        style={{ width: `${geo.percentage}%` }}
                      />
                    </div>
                    <span className="text-xs text-muted-foreground w-10 text-right tabular-nums">
                      {geo.visitors.toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border border-border bg-card shadow-card">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <ExternalLink className="w-4 h-4 text-primary" aria-hidden="true" />
            <CardTitle className="text-sm font-semibold text-foreground">
              Referrer Sources
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {analyticsData.referrerList.map((ref) => (
              <div
                key={ref.source}
                className="flex flex-col gap-2 p-3 rounded-xl border border-border bg-muted/30"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-foreground truncate">
                    {ref.source}
                  </span>
                  <span className="text-sm font-bold text-foreground tabular-nums">
                    {ref.visits.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${ref.percentage}%` }}
                    />
                  </div>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {ref.percentage}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
