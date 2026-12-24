'use client';

/**
 * Syntax highlighting for the developer docs code examples.
 *
 * #771: only Shiki's tiny regex engine and two themes ship with the app
 * chunk. Language grammars are never bundled — each one resolves via its own
 * dynamic chunk the first time a code block requests it, so unused grammars
 * cost nothing.
 *
 * Caching is delegated to the shared singleton in `lib/utils/highlighter.ts`,
 * so the Shiki core, the JavaScript regex engine, the themes and the WASM-free
 * highlighter instance are initialized exactly once per app, no matter how
 * many code blocks are rendered on a page.
 *
 * Unknown or unsupported languages degrade gracefully to plain text.
 */

import { useEffect, useState } from 'react';
import { type Language } from './codeSnippets';
import { SafeHtmlRenderer } from '@/components/shared/SafeHtmlRenderer';
import { CODE_THEMES } from '@/lib/docs/themes';
import {
  getHighlighterForLanguage,
  hasLanguage,
  resolveGrammarId,
} from '@/lib/utils/highlighter';

interface SyntaxHighlighterProps {
  code: string;
  language: Language;
}

/** Unhighlighted markup, styled by the same `.docs-code .shiki` rules. */
function plainHtml(code: string): string {
  const escaped = code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return `<pre class="shiki"><code>${escaped}</code></pre>`;
}

export function SyntaxHighlighter({ code, language }: SyntaxHighlighterProps) {
  const [highlighted, setHighlighted] = useState<{
    code: string;
    language: Language;
    html: string;
  } | null>(null);

  useEffect(() => {
    // Languages without a grammar stay on the plain-text rendering.
    if (!hasLanguage(language)) return;

    let cancelled = false;

    const highlight = async () => {
      try {
        const highlighter = await getHighlighterForLanguage(language);
        if (cancelled) return;

        const html = highlighter.codeToHtml(code, {
          lang: resolveGrammarId(language),
          themes: CODE_THEMES,
          defaultColor: false,
        });
        setHighlighted({ code, language, html });
      } catch (error) {
        console.error('Failed to highlight code:', error);
      }
    };

    void highlight();
    return () => {
      cancelled = true;
    };
  }, [code, language]);

  // Ignore a result for a previous snippet so the panel never shows code that
  // differs from the selected tab (or from what the copy button copies).
  const isCurrent = highlighted?.code === code && highlighted.language === language;

  return (
    <SafeHtmlRenderer
      className="docs-code"
      html={isCurrent ? highlighted.html : plainHtml(code)}
    />
  );
}
