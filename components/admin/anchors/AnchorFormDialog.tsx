"use client";

import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui";
import { FormField } from "@/components/admin/FormField";
import { apiClient } from "@/lib/api/axios";
import {
  KYC_LEVELS,
  SEP_PROTOCOLS,
  toAnchorPayload,
  toFormValues,
  validateAnchorForm,
  type AnchorFormValues,
} from "@/lib/anchors/validation";
import type { Anchor } from "@/lib/types";
import { getErrorMessage } from "@/lib/utils/apiError";

type TextField = Exclude<keyof AnchorFormValues, "kycLevels" | "protocols">;
type ListField = "kycLevels" | "protocols";

function useSaveAnchor(anchor: Anchor | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (values: AnchorFormValues) => {
      const payload = toAnchorPayload(values);
      if (anchor) await apiClient.put(`/api/admin/anchors/${encodeURIComponent(anchor.id)}`, payload);
      else await apiClient.post("/api/admin/anchors", payload);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin", "anchors"] });
      toast.success(anchor ? "Anchor updated" : "Anchor added");
    },
    onError: (error) => {
      toast.error(`Failed to ${anchor ? "update" : "create"} anchor`, { description: getErrorMessage(error) });
    },
  });
}

/** Creates an anchor when `anchor` is null, otherwise edits it. Mount it to open it. */
export function AnchorFormDialog({ anchor, onClose }: { anchor: Anchor | null; onClose: () => void }) {
  const save = useSaveAnchor(anchor);
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState(() => toFormValues(anchor));
  const [touched, setTouched] = useState<Partial<Record<keyof AnchorFormValues, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);

  const errors = validateAnchorForm(values);
  const errorFor = (key: keyof AnchorFormValues) => (submitted || touched[key] ? errors[key] : undefined);
  const touch = (key: keyof AnchorFormValues) => setTouched((t) => ({ ...t, [key]: true }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (save.isPending) return;
    setSubmitted(true);
    const invalid = Object.keys(errors);
    if (invalid.length > 0) {
      const controls = Array.from(formRef.current?.querySelectorAll<HTMLElement>("[id^='anchor-']") ?? []);
      controls.find((el) => invalid.includes(el.id.slice("anchor-".length)))?.focus();
      return;
    }
    save.mutate(values, { onSuccess: onClose });
  };

  const text = (
    key: TextField,
    label: string,
    opts: { required?: boolean; hint?: string; placeholder?: string; mono?: boolean; className?: string } = {},
  ) => (
    <FormField
      id={`anchor-${key}`}
      label={label}
      required={opts.required}
      hint={opts.hint}
      error={errorFor(key)}
      className={opts.className}
    >
      {(control) => (
        <Input
          {...control}
          numeric={opts.mono}
          placeholder={opts.placeholder}
          autoComplete="off"
          value={values[key]}
          onChange={(e) => {
            const value = e.target.value;
            setValues((v) => ({ ...v, [key]: value }));
          }}
          onBlur={() => touch(key)}
        />
      )}
    </FormField>
  );

  const list = (key: ListField, label: string, options: readonly string[]) => (
    <FormField id={`anchor-${key}`} label={label} required error={errorFor(key)}>
      {(control) => (
        <Select
          multiple
          value={values[key] as string[]}
          onValueChange={(next) => {
            // Keep the canonical order however the options were clicked.
            setValues((v) => ({ ...v, [key]: options.filter((o) => next.includes(o)) }));
            touch(key);
          }}
        >
          <SelectTrigger {...control} className="w-full">
            <SelectValue>
              {(selected: string[]) => (selected.length ? selected.join(", ") : "Select…")}
            </SelectValue>
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            {options.map((o) => (
              <SelectItem key={o} value={o}>
                {o}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </FormField>
  );

  const grid = "grid gap-4 sm:grid-cols-2";
  const legend = "mb-3 text-sm font-semibold text-foreground";

  return (
    <Dialog open onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{anchor ? `Edit ${anchor.name}` : "Add new anchor"}</DialogTitle>
          <DialogDescription>
            {anchor
              ? "Update this anchor's details and SEP configuration."
              : "Register a Stellar anchor for fiat settlement."}
          </DialogDescription>
        </DialogHeader>

        <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-6">
          <fieldset>
            <legend className={legend}>Details</legend>
            <div className={grid}>
              {text("name", "Name", { required: true, placeholder: "Cowrie Integrated" })}
              {text("code", "Code", { required: true, placeholder: "COWRIE", mono: true })}
              {text("currency", "Currency", { required: true, placeholder: "NGN", mono: true })}
              {text("country", "Country", { required: true, placeholder: "Nigeria" })}
              {text("flag", "Flag emoji", { placeholder: "🇳🇬" })}
              {text("settlementTime", "Settlement time", { placeholder: "Instant (< 2 mins)" })}
              {list("kycLevels", "KYC levels", KYC_LEVELS)}
              {text("websiteUrl", "Website URL", { placeholder: "https://anchor.example.com" })}
            </div>
          </fieldset>

          <fieldset>
            <legend className={legend}>SEP configuration</legend>
            <div className={grid}>
              {text("homeDomain", "Home domain", {
                placeholder: "anchor.example.com",
                hint: "Domain that hosts the anchor's stellar.toml.",
                mono: true,
              })}
              {list("protocols", "Protocols", SEP_PROTOCOLS)}
              {values.protocols.includes("SEP-24") &&
                text("sep24Endpoint", "SEP-24 endpoint", {
                  placeholder: "https://api.example.com/sep24",
                  hint: "Interactive deposit and withdrawal server.",
                  mono: true,
                  className: "sm:col-span-2",
                })}
              {values.protocols.includes("SEP-31") &&
                text("sep31Endpoint", "SEP-31 endpoint", {
                  placeholder: "https://api.example.com/sep31",
                  hint: "Cross-border payments server.",
                  mono: true,
                  className: "sm:col-span-2",
                })}
            </div>
          </fieldset>

          {save.isError && (
            <Alert variant="destructive">
              <AlertTriangle aria-hidden="true" />
              <AlertTitle>Couldn&apos;t save this anchor</AlertTitle>
              <AlertDescription>{getErrorMessage(save.error)}</AlertDescription>
            </Alert>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Saving…" : anchor ? "Save changes" : "Add anchor"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
