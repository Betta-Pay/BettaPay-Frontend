import {
  BarChart3,
  Users,
  ListOrdered,
  Anchor,
  RefreshCcw,
  ShieldAlert,
  Settings,
  ScrollText,
  PackageCheck,
  Fingerprint,
  Webhook,
  Coins,
  BellRing,
} from "lucide-react";
import type { NavItem } from "./types";
import { ROUTES } from "./routes";

export interface AdminNavGroup {
  label: string;
  items: NavItem[];
}

export const adminNavGroups: AdminNavGroup[] = [
  {
    label: "Operations",
    items: [
      { href: ROUTES.OVERVIEW, label: "Overview", icon: BarChart3 },
      { href: "/merchants", label: "Merchants", icon: Users },
      { href: "/admin/transactions", label: "Transactions", icon: ListOrdered },
      { href: "/anchors", label: "Anchors", icon: Anchor },
      { href: "/fx-management", label: "FX Management", icon: RefreshCcw },
      { href: "/batches", label: "Batches", icon: PackageCheck },
    ],
  },
  {
    label: "Risk & Compliance",
    items: [
      { href: "/compliance", label: "Compliance", icon: ShieldAlert },
      { href: "/audit", label: "Audit Log", icon: ScrollText },
      { href: "/security/ip-scores", label: "IP Scores", icon: Fingerprint },
      { href: "/alerts", label: "Alerts", icon: BellRing },
    ],
  },
  {
    label: "Platform",
    items: [
      { href: "/webhooks", label: "Webhooks", icon: Webhook },
      { href: "/assets", label: "Assets", icon: Coins },
      { href: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
];

export const adminNavItems: NavItem[] = adminNavGroups.flatMap((g) => g.items);
