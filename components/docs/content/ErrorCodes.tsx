import { errorCatalog } from '@/lib/docs/errors';
import {
  ANCHOR_OFFSET_CLASS,
  SectionShell,
  P,
  Code,
  Ul,
  Callout,
  Table,
  TableHeadRow,
  TableHeaderCell,
  TableRow,
  TableCell,
} from './primitives';
import { Snippet } from './Snippet';

const errorShape = `{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "amountUsdc must be a positive number",
    "details": [
      { "path": "amountUsdc", "message": "Expected positive number" }
    ]
  }
}`;

function statusTone(status: number): string {
  if (status >= 500) return 'bg-destructive/10 text-destructive';
  if (status === 429) return 'bg-violet-500/10 text-violet-600 dark:text-violet-400';
  return 'bg-amber-500/10 text-amber-600 dark:text-amber-400';
}

/** "Error Codes" — the full catalog with causes and resolutions. */
export function ErrorCodes() {
  return (
    <SectionShell
      id="error-codes"
      lead="Every failure returns the same envelope with a stable, machine-readable code. Branch on error.code — messages may be reworded, codes will not."
    >
      <Snippet code={errorShape} lang="json" filename="Error envelope" />

      {/* Summary table */}
      <Table minWidth="md">
        <thead>
          <TableHeadRow>
            <TableHeaderCell>Code</TableHeaderCell>
            <TableHeaderCell>HTTP</TableHeaderCell>
            <TableHeaderCell>Meaning</TableHeaderCell>
          </TableHeadRow>
        </thead>
        <tbody>
          {errorCatalog.map((entry) => (
            <TableRow key={entry.code}>
              <TableCell>
                <a
                  href={`#error-${entry.code.toLowerCase()}`}
                  className="font-mono text-xs font-medium text-primary underline-offset-4 hover:underline"
                >
                  {entry.code}
                </a>
              </TableCell>
              <TableCell>
                <span
                  className={`inline-flex rounded-md px-1.5 py-0.5 font-mono text-xs font-semibold ${statusTone(entry.status)}`}
                >
                  {entry.status}
                </span>
              </TableCell>
              <TableCell className="text-xs leading-relaxed text-muted-foreground">
                {entry.meaning}
              </TableCell>
            </TableRow>
          ))}
        </tbody>
      </Table>

      {/* Detail per code */}
      <div className="space-y-6">
        {errorCatalog.map((entry) => (
          <div
            key={entry.code}
            className="min-w-0 rounded-2xl border border-border bg-card/40 p-5"
          >
            <div className="flex flex-wrap items-center gap-2">
              <h4
                id={`error-${entry.code.toLowerCase()}`}
                className={`${ANCHOR_OFFSET_CLASS} break-words font-mono text-sm font-semibold text-foreground`}
              >
                {entry.code}
              </h4>
              <span
                className={`inline-flex rounded-md px-1.5 py-0.5 font-mono text-xs font-semibold ${statusTone(entry.status)}`}
              >
                {entry.status}
              </span>
            </div>
            <P className="mt-2">{entry.meaning}</P>

            <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Common causes
            </p>
            <Ul className="mt-2">
              {entry.causes.map((cause) => (
                <li key={cause}>{cause}</li>
              ))}
            </Ul>

            <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              How to resolve
            </p>
            <P className="mt-2">{entry.resolution}</P>
          </div>
        ))}
      </div>

      <Callout variant="tip" title="Retry only what is retryable">
        <Code>408</Code>, <Code>429</Code>, <Code>500</Code> and <Code>504</Code> are transient —
        retry with exponential backoff and jitter. <Code>400</Code>, <Code>403</Code>,{' '}
        <Code>404</Code> and <Code>409</Code> will fail identically until you change the request.
      </Callout>
    </SectionShell>
  );
}
