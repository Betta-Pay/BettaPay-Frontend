"use client";

import { useId, useState } from 'react';
import { Code2 } from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui';
import { CodeTabBar } from '@/components/docs/CodeTabBar';
import { CopyButton } from '@/components/docs/CopyButton';
import { codeSnippets, type Language, type Operation } from './codeSnippets';
import { SyntaxHighlighter } from './SyntaxHighlighter';

const LANGUAGES: { id: Language; label: string }[] = [
  { id: 'javascript', label: 'JavaScript' },
  { id: 'python', label: 'Python' },
  { id: 'php', label: 'PHP' },
  { id: 'go', label: 'Go' },
];

const OPERATIONS: { id: Operation; label: string }[] = [
  { id: 'create-payment-link', label: 'Create Payment Link' },
  { id: 'list-transactions', label: 'List Transactions' },
  { id: 'initiate-settlement', label: 'Initiate Settlement' },
  { id: 'get-fx-quote', label: 'Get FX Quote' },
];

interface CodeExampleProps {
  /** Called after a copy attempt with whether the clipboard write succeeded. */
  onCopyResult?: (ok: boolean) => void;
}

export function CodeExample({ onCopyResult }: CodeExampleProps) {
  const [activeLanguage, setActiveLanguage] = useState(0);
  const [operation, setOperation] = useState<Operation>('create-payment-link');
  const baseId = useId();
  const panelId = `${baseId}-panel`;

  const language = LANGUAGES[activeLanguage];
  const code = codeSnippets[operation][language.id];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Code2 className="size-4 text-primary" aria-hidden="true" /> Code Example
        </CardTitle>
        <CardDescription>
          Pick an operation, then copy the snippet in your language.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div role="group" aria-label="Operation" className="flex flex-wrap gap-2">
          {OPERATIONS.map(({ id, label }) => (
            <Button
              key={id}
              size="xs"
              variant={operation === id ? 'default' : 'outline'}
              aria-pressed={operation === id}
              onClick={() => setOperation(id)}
            >
              {label}
            </Button>
          ))}
        </div>

        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <CodeTabBar
            tabs={LANGUAGES}
            active={activeLanguage}
            onChange={setActiveLanguage}
            label="Code example language"
            baseId={baseId}
            panelId={panelId}
            action={
              <CopyButton
                value={code}
                label={`Copy ${language.label} example`}
                onResult={onCopyResult}
              />
            }
          />
          <div
            role="tabpanel"
            id={panelId}
            aria-labelledby={`${baseId}-tab-${activeLanguage}`}
          >
            <SyntaxHighlighter code={code} language={language.id} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
