import type { ComponentType } from 'react';
import { docsSectionIds } from '@/lib/docs/navigation';
import { Overview } from './Overview';
import { Authentication } from './Authentication';
import { Quickstart } from './Quickstart';
import { Merchants } from './Merchants';
import { Payments } from './Payments';
import { Settlements } from './Settlements';
import { FxRates } from './FxRates';
import { WebhookEvents } from './WebhookEvents';
import { ErrorCodes } from './ErrorCodes';
import { HttpStatus } from './HttpStatus';
import { WebhookIntegration } from './WebhookIntegration';
import { IdempotencyKeys } from './IdempotencyKeys';
import { TestingTestnet } from './TestingTestnet';

export {
  Overview,
  Authentication,
  Quickstart,
  Merchants,
  Payments,
  Settlements,
  FxRates,
  WebhookEvents,
  ErrorCodes,
  HttpStatus,
  WebhookIntegration,
  IdempotencyKeys,
  TestingTestnet,
};

/**
 * Single registry mapping a docs section id (from `lib/docs/navigation.ts`) to
 * its content component. Both `/docs` and `/docs/[...slug]` render from this
 * map, so ordering, anchors and headings can never drift from navigation.
 */
export const docsContentComponents: Record<string, ComponentType> = {
  overview: Overview,
  authentication: Authentication,
  quickstart: Quickstart,
  merchants: Merchants,
  payments: Payments,
  settlements: Settlements,
  'fx-rates': FxRates,
  'webhook-events': WebhookEvents,
  'error-codes': ErrorCodes,
  'http-status': HttpStatus,
  'webhook-integration': WebhookIntegration,
  'idempotency-keys': IdempotencyKeys,
  'testing-testnet': TestingTestnet,
};

export interface DocsContentModule {
  id: string;
  Component: ComponentType;
}

/** Sections in navigation order, ready to render on the `/docs` single-page view. */
export const docsContentModules: DocsContentModule[] = docsSectionIds.map((id) => {
  const Component = docsContentComponents[id];
  if (!Component) {
    throw new Error(`Missing docs content component for section "${id}"`);
  }
  return { id, Component };
});
