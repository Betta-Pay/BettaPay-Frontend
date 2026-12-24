import { Check, Circle, Clock, Loader2, TimerOff, X, type LucideIcon } from 'lucide-react';
import type { ApiPayment } from '@/lib/api/hooks';
import { STATUS_TONE_BADGE, type StatusTone } from '@/lib/status/palette';
import { PAYMENT_STATUS, normalizePaymentStatus } from '@/lib/utils/constants';
import { formatDate } from '@/lib/utils/format';
import { cn } from '@/lib/utils';

type StepState = 'done' | 'waiting' | 'active' | 'failed' | 'expired' | 'upcoming';

export interface TimelineStep {
  title: string;
  description?: string;
  state: StepState;
}

/** The fields both `ApiPayment` and the mock `Transaction` can supply. */
export type TimelineSource = Pick<ApiPayment, 'status' | 'txHash'> &
  Partial<Pick<ApiPayment, 'createdAt' | 'stellarOpId' | 'settlementBatch'>>;

const STEP_STYLE: Record<StepState, { icon: LucideIcon; tone: StatusTone; label: string }> = {
  done: { icon: Check, tone: 'ok', label: 'Complete' },
  waiting: { icon: Clock, tone: 'warn', label: 'Waiting' },
  active: { icon: Loader2, tone: 'info', label: 'In progress' },
  failed: { icon: X, tone: 'down', label: 'Failed' },
  expired: { icon: TimerOff, tone: 'neutral', label: 'Expired' },
  upcoming: { icon: Circle, tone: 'neutral', label: 'Not started' },
};

const paymentStep = (status: string, txHash: string | null): TimelineStep => {
  switch (status) {
    case PAYMENT_STATUS.COMPLETED:
      return {
        title: 'Payment confirmed',
        description: txHash ? 'Recorded on the Stellar network' : undefined,
        state: 'done',
      };
    case PAYMENT_STATUS.PROCESSING:
      return { title: 'Confirming payment', state: 'active' };
    case PAYMENT_STATUS.FAILED:
      return { title: 'Payment failed', state: 'failed' };
    case PAYMENT_STATUS.EXPIRED:
      return { title: 'Payment expired', state: 'expired' };
    case PAYMENT_STATUS.PENDING:
      return { title: 'Awaiting payment', state: 'waiting' };
    default:
      return { title: `Payment status: ${status}`, state: 'waiting' };
  }
};

const settlementStep = (source: TimelineSource, isPaid: boolean): TimelineStep => {
  const batch = source.settlementBatch;
  if (batch) {
    const description = `Batch status: ${batch.status.replace(/_/g, ' ')}`;
    // A mixed batch doesn't say which side this payment landed on.
    if (batch.status === 'completed_with_failures') {
      return { title: 'Settlement batch finished with failures', description, state: 'waiting' };
    }
    switch (normalizePaymentStatus(batch.status)) {
      case PAYMENT_STATUS.COMPLETED:
        return { title: 'Funds settled', description, state: 'done' };
      case PAYMENT_STATUS.FAILED:
        return { title: 'Settlement failed', description, state: 'failed' };
      default:
        return { title: 'Settlement in progress', description, state: 'active' };
    }
  }
  if (source.stellarOpId) return { title: 'Funds settled', state: 'done' };
  return { title: 'Awaiting settlement', state: isPaid ? 'waiting' : 'upcoming' };
};

/**
 * Derives the lifecycle strictly from fields on the transaction. Only creation
 * has a timestamp in the API, so no other step claims one.
 */
export function buildTimeline(source: TimelineSource): TimelineStep[] {
  const status = normalizePaymentStatus(source.status);
  const steps: TimelineStep[] = [
    {
      title: 'Payment created',
      description: source.createdAt ? formatDate(source.createdAt) : undefined,
      state: 'done',
    },
    paymentStep(status, source.txHash),
  ];
  // A failed or expired payment never reaches settlement.
  if (status !== PAYMENT_STATUS.FAILED && status !== PAYMENT_STATUS.EXPIRED) {
    steps.push(settlementStep(source, status === PAYMENT_STATUS.COMPLETED));
  }
  return steps;
}

export function TransactionTimeline({ transaction }: { transaction: TimelineSource }) {
  const steps = buildTimeline(transaction);

  return (
    <ol
      aria-label="Transaction status timeline"
      className="rounded-xl border border-border bg-card p-3"
    >
      {steps.map((step, index) => {
        const { icon: Icon, tone, label } = STEP_STYLE[step.state];
        const isLast = index === steps.length - 1;
        return (
          <li key={step.title} className={cn('relative flex gap-3', !isLast && 'pb-4')}>
            {!isLast && (
              <span
                className="absolute bottom-0 left-3 top-6 w-px -translate-x-1/2 bg-border"
                aria-hidden="true"
              />
            )}
            <span
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-full border',
                STATUS_TONE_BADGE[tone],
              )}
              aria-hidden="true"
            >
              <Icon
                className={cn(
                  'size-3',
                  step.state === 'active' && 'animate-spin motion-reduce:animate-none',
                )}
              />
            </span>
            <div className="min-w-0 pt-0.5">
              <p
                className={cn(
                  'text-sm font-medium',
                  step.state === 'upcoming' ? 'text-muted-foreground' : 'text-foreground',
                )}
              >
                {step.title}
                <span className="sr-only"> ({label})</span>
              </p>
              {step.description && (
                <p className="text-xs tabular-nums text-muted-foreground">{step.description}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
