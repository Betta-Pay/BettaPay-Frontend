import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

/** Breadcrumb from a settings sub-page back to the main settings screen. */
export function SettingsBackLink() {
  return (
    <Link
      href="/settings"
      className="inline-flex min-h-11 items-center gap-1.5 font-medium hover:text-foreground"
    >
      <ArrowLeft className="size-3.5" aria-hidden="true" /> Settings
    </Link>
  );
}
