import { FlaskConical, Radio } from "lucide-react";
import { Badge } from "@/components/ui";
import { cn } from "@/lib/utils";

export type KeyEnvironment = "live" | "test";

/** Derive the environment from a key prefix (`bp_live_` / `bp_test_`). */
export function environmentFromPrefix(prefix: string): KeyEnvironment {
  return prefix.startsWith("bp_live_") ? "live" : "test";
}

/**
 * Live vs sandbox marker for API keys. Differs in label, icon and tone so the
 * two are never told apart by color alone.
 */
export function KeyEnvironmentBadge({
  environment,
  className,
}: {
  environment: KeyEnvironment;
  className?: string;
}) {
  const isLive = environment === "live";
  const Icon = isLive ? Radio : FlaskConical;
  return (
    <Badge
      variant={isLive ? "success" : "warning"}
      data-environment={environment}
      className={cn("font-sans font-bold uppercase tracking-wide", className)}
    >
      <Icon aria-hidden="true" />
      {isLive ? "Live" : "Sandbox"}
    </Badge>
  );
}
