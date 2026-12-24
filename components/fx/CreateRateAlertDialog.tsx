"use client";

import { useId, useState, type FormEvent } from "react";
import { Bell, Check, Mail, Webhook, Zap, type LucideIcon } from "lucide-react";

import {
  Button,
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
} from "@/components/ui";
import { useNotify } from "@/lib/hooks/useNotify";
import {
  useRateAlertStore,
  type RateAlertChannel,
  type RateAlertRecurrence,
} from "@/lib/store/rateAlertStore";
import { cn } from "@/lib/utils";

export const RATE_ALERT_CHANNELS: Record<
  RateAlertChannel,
  { label: string; icon: LucideIcon }
> = {
  in_app: { label: "In-app", icon: Bell },
  email: { label: "Email", icon: Mail },
  webhook: { label: "Webhook", icon: Webhook },
};

type Condition = "above" | "below";

const PAIRS = ["USDC/NGN", "EURC/NGN", "XLM/NGN"];
const CONDITION_LABELS: Record<Condition, string> = {
  above: "Goes above (≥)",
  below: "Goes below (≤)",
};
const RECURRENCE_LABELS: Record<RateAlertRecurrence, string> = {
  once: "One-time",
  recurring: "Recurring",
};

type FormErrors = { target?: string; channels?: string; amount?: string };

function isPositiveNumber(value: string): boolean {
  const parsed = Number(value);
  return value.trim() !== "" && Number.isFinite(parsed) && parsed > 0;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-xs font-medium text-destructive">
      {message}
    </p>
  );
}

/** Mounted only while the dialog is open, so every visit starts from defaults. */
function CreateRateAlertForm({ onClose }: { onClose: () => void }) {
  const notify = useNotify();
  const { addAlert } = useRateAlertStore();
  const id = useId();

  const [pair, setPair] = useState(PAIRS[0]);
  const [condition, setCondition] = useState<Condition>("above");
  const [target, setTarget] = useState("");
  const [recurrence, setRecurrence] = useState<RateAlertRecurrence>("once");
  const [channels, setChannels] = useState<RateAlertChannel[]>(["in_app"]);
  const [autoExecute, setAutoExecute] = useState(false);
  const [autoExecuteAmount, setAutoExecuteAmount] = useState("5000");
  const [errors, setErrors] = useState<FormErrors>({});

  const asset = pair.split("/")[0];

  const toggleChannel = (channel: RateAlertChannel) => {
    setChannels((prev) =>
      prev.includes(channel) ? prev.filter((c) => c !== channel) : [...prev, channel],
    );
    setErrors((prev) => ({ ...prev, channels: undefined }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextErrors: FormErrors = {
      target: isPositiveNumber(target) ? undefined : "Enter a target rate greater than 0.",
      amount:
        !autoExecute || isPositiveNumber(autoExecuteAmount)
          ? undefined
          : "Enter an amount greater than 0.",
      channels: channels.length > 0 ? undefined : "Pick at least one delivery channel.",
    };
    setErrors(nextErrors);

    const firstInvalid = nextErrors.target
      ? "target"
      : nextErrors.amount
        ? "amount"
        : nextErrors.channels
          ? "channel-in_app"
          : null;
    if (firstInvalid) {
      document.getElementById(`${id}-${firstInvalid}`)?.focus();
      return;
    }

    addAlert({ pair, condition, target: Number(target), recurrence, channels });
    notify.success(
      autoExecute
        ? `Alert created with Auto-Execute: Will automatically swap ${autoExecuteAmount} ${asset} when rate ${condition} ₦${target}`
        : recurrence === "recurring"
          ? "Recurring rate alert created"
          : "One-time rate alert created",
    );
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-pair`}>Currency pair</Label>
          <Select value={pair} onValueChange={(value) => value && setPair(value)}>
            <SelectTrigger id={`${id}-pair`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAIRS.map((value) => (
                <SelectItem key={value} value={value}>
                  {value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${id}-condition`}>Condition</Label>
          <Select
            value={condition}
            items={CONDITION_LABELS}
            onValueChange={(value) => value && setCondition(value as Condition)}
          >
            <SelectTrigger id={`${id}-condition`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(CONDITION_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${id}-target`}>Target rate (₦)</Label>
          <Input
            id={`${id}-target`}
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            numeric
            placeholder="e.g. 1650"
            value={target}
            onChange={(e) => {
              setTarget(e.target.value);
              setErrors((prev) => ({ ...prev, target: undefined }));
            }}
            invalid={Boolean(errors.target)}
            aria-describedby={errors.target ? `${id}-target-error` : undefined}
          />
          <FieldError id={`${id}-target-error`} message={errors.target} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${id}-recurrence`}>Frequency</Label>
          <Select
            value={recurrence}
            items={RECURRENCE_LABELS}
            onValueChange={(value) => value && setRecurrence(value as RateAlertRecurrence)}
          >
            <SelectTrigger id={`${id}-recurrence`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(RECURRENCE_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <fieldset
        className="space-y-2"
        aria-describedby={errors.channels ? `${id}-channels-error` : undefined}
      >
        <legend className="text-sm font-medium text-foreground">Delivery channels</legend>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(RATE_ALERT_CHANNELS) as RateAlertChannel[]).map((channel) => {
            const { label, icon: Icon } = RATE_ALERT_CHANNELS[channel];
            const selected = channels.includes(channel);
            const StateIcon = selected ? Check : Icon;
            return (
              <button
                key={channel}
                id={`${id}-channel-${channel}`}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleChannel(channel)}
                className={cn(
                  "inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-popover",
                  selected
                    ? "border-primary bg-primary text-primary-foreground hover:bg-primary-hover"
                    : "border-input bg-background text-foreground hover:bg-muted",
                )}
              >
                <StateIcon className="size-4" aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>
        <FieldError id={`${id}-channels-error`} message={errors.channels} />
      </fieldset>

      <div className="space-y-3 rounded-xl border border-border bg-muted/50 p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
              <Zap className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              Auto-execute conversion
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Convert automatically when the condition is met.
            </p>
          </div>
          <Toggle
            checked={autoExecute}
            onCheckedChange={setAutoExecute}
            label="Auto-execute conversion"
            hideLabel
          />
        </div>

        {autoExecute && (
          <div className="space-y-1.5 border-t border-border pt-3">
            <Label htmlFor={`${id}-amount`}>Amount to convert ({asset})</Label>
            <Input
              id={`${id}-amount`}
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              numeric
              value={autoExecuteAmount}
              onChange={(e) => {
                setAutoExecuteAmount(e.target.value);
                setErrors((prev) => ({ ...prev, amount: undefined }));
              }}
              invalid={Boolean(errors.amount)}
              aria-describedby={errors.amount ? `${id}-amount-error` : undefined}
            />
            <FieldError id={`${id}-amount-error`} message={errors.amount} />
          </div>
        )}
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">{autoExecute ? "Set trigger" : "Create alert"}</Button>
      </DialogFooter>
    </form>
  );
}

export function CreateRateAlertDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create rate alert</DialogTitle>
          <DialogDescription>
            Get notified, or convert automatically, when a rate reaches your target.
          </DialogDescription>
        </DialogHeader>
        <CreateRateAlertForm onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
