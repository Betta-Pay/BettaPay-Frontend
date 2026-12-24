"use client";

import { useId, useState } from 'react';
import type { HighlightedSample } from '@/lib/docs/types';
import { CodeTabBar } from './CodeTabBar';
import { CopyButton } from './CopyButton';
import { SafeHtmlRenderer } from '@/components/shared/SafeHtmlRenderer';

interface RequestExampleProps {
  /** Pre-highlighted samples (cURL, Node, Python, React, …), in tab order. */
  samples: HighlightedSample[];
}

/**
 * Tabbed, syntax-highlighted request examples. The tab bar (and its keyboard
 * handling) is shared with the developer portal through `CodeTabBar`.
 */
export function RequestExample({ samples }: RequestExampleProps) {
  const [active, setActive] = useState(0);
  const baseId = useId();

  if (samples.length === 0) return null;

  const current = samples[active];

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <CodeTabBar
        tabs={samples.map((sample) => ({ id: sample.language, label: sample.label }))}
        active={active}
        onChange={setActive}
        label="Request example language"
        baseId={baseId}
        action={<CopyButton value={current.code} label={`Copy ${current.label} example`} />}
      />

      {samples.map((sample, index) => (
        <div
          key={sample.language}
          role="tabpanel"
          id={`${baseId}-panel-${index}`}
          aria-labelledby={`${baseId}-tab-${index}`}
          hidden={index !== active}
          className="group/panel relative"
        >
          <SafeHtmlRenderer className="docs-code" html={sample.html} />
          <div className="pointer-events-none absolute bottom-3 right-3 z-10 opacity-0 transition-opacity group-focus-within/panel:opacity-100 group-hover/panel:opacity-100">
            <CopyButton
              value={sample.code}
              label={`Copy ${sample.label} snippet`}
              className="pointer-events-auto border border-border bg-card shadow-sm"
            />
          </div>
        </div>
      ))}
    </div>
  );
}
