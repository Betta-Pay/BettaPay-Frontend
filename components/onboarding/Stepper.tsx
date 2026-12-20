import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

type Props = {
  steps: string[];
  currentStep: number;
  onStepClick: (step: number) => void;
};

export function Stepper({ steps, currentStep, onStepClick }: Props) {
  const safeStep = Math.max(0, Math.min(steps.length - 1, currentStep));
  const progressPct = Math.round(((safeStep + 1) / Math.max(1, steps.length)) * 100);
  const currentLabel = steps[safeStep] ?? "";

  return (
    <div className="space-y-3 sm:space-y-0">
      {/* Compact mobile summary header: step pill + current label + progress bar */}
      <div className="space-y-2.5 sm:hidden" data-testid="stepper-mobile-summary">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Badge variant="info" className="shrink-0 font-semibold">
              Step {safeStep + 1} of {steps.length}
            </Badge>
            <span className="truncate text-sm font-semibold text-foreground">
              {currentLabel}
            </span>
          </div>
          <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
            {progressPct}%
          </span>
        </div>

        <Progress
          value={progressPct}
          size="sm"
          label={`Step ${safeStep + 1} of ${steps.length}: ${currentLabel}`}
        />
      </div>

      {/* Unified responsive step rail: compact nodes on mobile, 6-node labeled rail on desktop */}
      <ol
        className="grid items-start gap-1 sm:gap-0"
        style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
        aria-label="Onboarding progress"
      >
        {steps.map((label, index) => {
          const complete = index < safeStep;
          const active = index === safeStep;
          const hasLeftConnector = index > 0;
          const hasRightConnector = index < steps.length - 1;

          return (
            <li key={label} className="relative min-w-0">
              {/* Desktop horizontal rail connectors */}
              {hasLeftConnector && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute top-4 right-1/2 left-0 hidden h-0.5 sm:block",
                    index <= safeStep ? "bg-primary" : "bg-border"
                  )}
                />
              )}
              {hasRightConnector && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute top-4 right-0 left-1/2 hidden h-0.5 sm:block",
                    complete ? "bg-primary" : "bg-border"
                  )}
                />
              )}

              <button
                type="button"
                onClick={() => onStepClick(index)}
                className="group relative z-10 flex w-full flex-col items-center rounded-lg px-0.5 py-1 text-center outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                aria-current={active ? "step" : undefined}
                aria-label={`Step ${index + 1}: ${label} (${complete ? "completed" : active ? "current step" : "upcoming"})`}
              >
                <span
                  className={cn(
                    "flex size-7 items-center justify-center rounded-full border text-xs font-semibold transition-all sm:size-8 sm:text-sm",
                    complete &&
                      "border-primary bg-primary text-primary-foreground shadow-xs",
                    active &&
                      "border-primary bg-card text-primary ring-4 ring-primary/15",
                    !complete &&
                      !active &&
                      "border-border bg-card text-muted-foreground group-hover:border-input group-hover:text-foreground"
                  )}
                >
                  {complete ? (
                    <Check
                      className="size-3.5 sm:size-4"
                      data-testid="completed-icon"
                      aria-hidden="true"
                    />
                  ) : (
                    index + 1
                  )}
                </span>

                <span
                  className={cn(
                    "sr-only sm:not-sr-only sm:mt-2 sm:block sm:w-full sm:truncate sm:px-1 sm:text-xs sm:font-medium",
                    active
                      ? "font-semibold text-foreground"
                      : complete
                        ? "text-foreground/85"
                        : "text-muted-foreground"
                  )}
                >
                  {label}
                </span>
                <span className="sr-only">
                  {`Step ${index + 1} of ${steps.length}: ${label} ${complete ? "- completed" : active ? "- current step" : ""}`}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
