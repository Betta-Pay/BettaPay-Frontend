"use client";

import { useState } from "react";
import { BellRing } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { useAlertFeed } from "@/lib/alerts/useAlertFeed";
import { useNotify } from "@/lib/hooks/useNotify";
import { validateRulePatch } from "@/lib/alerts/rules";
import { ALERT_SEVERITIES, type AlertRule, type AlertSeverity } from "@/lib/alerts/types";

interface Draft {
  enabled: boolean;
  threshold: string;
  windowMinutes: string;
  severity: AlertSeverity;
}

const toDraft = (r: AlertRule): Draft => ({
  enabled: r.enabled,
  threshold: String(r.threshold),
  windowMinutes: String(r.windowMinutes),
  severity: r.severity,
});

const toNumber = (value: string): number => (value.trim() === "" ? NaN : Number(value));

const toCandidate = (draft: Draft) => ({
  enabled: draft.enabled,
  threshold: toNumber(draft.threshold),
  windowMinutes: toNumber(draft.windowMinutes),
  severity: draft.severity,
});

/** Validation message for one numeric field, using the same rules as the API. */
function fieldError(field: "threshold" | "windowMinutes", value: string): string | null {
  const result = validateRulePatch({ [field]: toNumber(value) });
  return result.ok ? null : result.error;
}

interface NumericFieldProps {
  id: string;
  label: string;
  unit: string;
  inputMode: "decimal" | "numeric";
  value: string;
  error: string | null;
  onChange: (value: string) => void;
}

function NumericField({ id, label, unit, inputMode, value, error, onChange }: NumericFieldProps) {
  return (
    <div className="flex flex-col gap-1 text-xs font-medium">
      <label htmlFor={id}>
        {label} <span className="sr-only">({unit})</span>
      </label>
      <div
        className={`flex h-9 items-center rounded-lg border bg-background focus-within:ring-2 focus-within:ring-ring ${
          error ? "border-destructive" : ""
        }`}
      >
        <input
          id={id}
          inputMode={inputMode}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="h-full w-full min-w-0 rounded-lg bg-transparent px-2 text-right font-mono text-sm tabular-nums outline-none"
        />
        <span aria-hidden="true" className="shrink-0 pr-2 text-muted-foreground">
          {unit}
        </span>
      </div>
      {error && (
        <p id={`${id}-error`} className="font-normal text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function RuleForm({ rule }: { rule: AlertRule }) {
  const notify = useNotify();
  const { updateRule } = useAlertFeed();
  // Only the edited fields are held. The feed replaces the rule objects on every
  // poll, so copying the whole rule into state would discard what is being typed.
  const [edits, setEdits] = useState<Partial<Draft>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const saved = toDraft(rule);
  const draft: Draft = { ...saved, ...edits };
  const dirty = (Object.keys(saved) as (keyof Draft)[]).some((key) => draft[key] !== saved[key]);
  const thresholdError = fieldError("threshold", draft.threshold);
  const windowError = fieldError("windowMinutes", draft.windowMinutes);
  const invalid = thresholdError !== null || windowError !== null;

  const change = (patch: Partial<Draft>) => {
    setEdits((current) => ({ ...current, ...patch }));
    setError(null);
  };

  const reset = () => {
    setEdits({});
    setError(null);
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!dirty || saving) return;
    const result = validateRulePatch(toCandidate(draft));
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await updateRule(rule.id, result.patch);
      setEdits({});
      notify.success(`${rule.name} saved`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to save rule";
      setError(message);
      notify.error(message);
    } finally {
      setSaving(false);
    }
  }

  const fieldId = (name: string) => `${rule.id}-${name}`;

  return (
    <form
      onSubmit={save}
      noValidate
      className={`space-y-3 rounded-xl border p-3 ${dirty ? "border-status-warn-border" : "border-border"}`}
      aria-label={rule.name}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium">{rule.name}</p>
          <p className="text-xs text-muted-foreground">{rule.description}</p>
        </div>
        <label className="flex items-center gap-2 text-xs font-medium">
          <input type="checkbox" checked={draft.enabled} onChange={(e) => change({ enabled: e.target.checked })} />
          Enabled
        </label>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <NumericField
          id={fieldId("threshold")}
          label="Threshold"
          unit={rule.unit}
          inputMode="decimal"
          value={draft.threshold}
          error={thresholdError}
          onChange={(threshold) => change({ threshold })}
        />
        <NumericField
          id={fieldId("window")}
          label="Window"
          unit="min"
          inputMode="numeric"
          value={draft.windowMinutes}
          error={windowError}
          onChange={(windowMinutes) => change({ windowMinutes })}
        />
        <label htmlFor={fieldId("severity")} className="flex flex-col gap-1 text-xs font-medium">
          Severity
          <select
            id={fieldId("severity")}
            value={draft.severity}
            onChange={(e) => change({ severity: e.target.value as AlertSeverity })}
            className="h-9 rounded-lg border bg-background px-2 text-sm"
          >
            {ALERT_SEVERITIES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </div>
      {dirty && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-status-warn-border bg-status-warn-bg px-3 py-2">
          <p role="status" className="text-xs font-semibold text-status-warn">
            Unsaved changes
          </p>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={reset} disabled={saving}>
              Reset
            </Button>
            <Button type="submit" size="sm" disabled={saving || invalid}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}

/** Per-rule threshold configuration for the admin alert rules. */
export function ThresholdEditor() {
  const { rules, loaded, error } = useAlertFeed();
  return (
    <Card className="border border-border bg-card shadow-sm md:col-span-2">
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="rounded-xl bg-amber-500/10 p-2 text-amber-600 dark:text-amber-400">
            <BellRing className="h-5 w-5" />
          </div>
          <div>
            <CardTitle className="text-base font-semibold">Alert thresholds</CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              An alert is raised when a metric reaches its threshold within the window.
            </p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 pt-0">
        {!loaded && <p className="text-sm text-muted-foreground">Loading rules…</p>}
        {loaded && rules.length === 0 && (
          <p className="text-sm text-destructive">{error ?? "No alert rules available."}</p>
        )}
        {rules.map((rule) => (
          <RuleForm key={rule.id} rule={rule} />
        ))}
      </CardContent>
    </Card>
  );
}
