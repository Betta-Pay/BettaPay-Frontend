"use client";

import { Languages } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { usePathname, useRouter } from "next/navigation";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  isSupportedLocale,
  localeStorageKey,
  stripLocalePrefix,
  supportedLocales,
  type Locale,
} from "@/lib/i18n/config";
import { getLocaleDirection } from "@/lib/i18n/locales";

export function LanguageSelector() {
  const { i18n, t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [currentLocale, setCurrentLocale] = useState<Locale>("en");

  // Determine the current locale on mount in the browser only
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(localeStorageKey);
      if (saved && isSupportedLocale(saved)) {
        setCurrentLocale(saved);
      } else if (isSupportedLocale(i18n.resolvedLanguage)) {
        setCurrentLocale(i18n.resolvedLanguage);
      }
    } catch {
      // localStorage access may fail in private mode; fall back to i18n state
    }
    setMounted(true);
  }, [i18n.resolvedLanguage]);

  const localeItems = useMemo(
    () =>
      supportedLocales.map((locale) => ({
        value: locale,
        label: t(`languages.${locale}`),
      })),
    [t],
  );

  const changeLanguage = (locale: string) => {
    if (!isSupportedLocale(locale)) return;
    try {
      window.localStorage.setItem(localeStorageKey, locale);
      document.documentElement.lang = locale;
      document.documentElement.dir = getLocaleDirection(locale);
    } catch {
      // localStorage access may fail in private mode; still change language in memory
    }
    setCurrentLocale(locale);
    void i18n.changeLanguage(locale);

    // Navigate to the locale-prefixed URL so the path always reflects the
    // active language (important for SEO and bookmarkability).
    const basePath = stripLocalePrefix(pathname ?? "/");
    const newPath = `/${locale}${basePath === "/" ? "" : basePath}`;
    router.push(newPath);
  };

  if (!mounted) {
    return (
      <Select disabled value={currentLocale} items={localeItems}>
        <SelectTrigger
          size="sm"
          aria-label={t("common.language")}
          className="h-9 min-w-[7.5rem] rounded-xl border-border bg-card/80 px-2.5 text-xs sm:text-sm font-medium text-muted-foreground shadow-xs"
        >
          <Languages className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="truncate">{t("common.language")}</span>
        </SelectTrigger>
      </Select>
    );
  }

  return (
    <Select
      value={currentLocale}
      items={localeItems}
      onValueChange={(value) => {
        if (typeof value === "string") {
          changeLanguage(value);
        }
      }}
    >
      <SelectTrigger
        size="sm"
        aria-label={t("common.language")}
        className="h-9 min-w-[7.5rem] rounded-xl border-border bg-card/80 px-2.5 text-xs sm:text-sm font-medium text-foreground shadow-xs hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Languages className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <SelectValue placeholder={t("common.language")}>
          {(value: unknown) => {
            const active =
              typeof value === "string" && isSupportedLocale(value)
                ? value
                : currentLocale;
            return (
              <span className="flex items-center gap-1.5 min-w-0">
                <span className="truncate">{t(`languages.${active}`)}</span>
                <span
                  aria-hidden="true"
                  data-testid="language-locale-badge"
                  className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  {active}
                </span>
              </span>
            );
          }}
        </SelectValue>
      </SelectTrigger>

      <SelectContent
        align="end"
        alignItemWithTrigger={false}
        className="min-w-[11.5rem] rounded-xl border-border shadow-dropdown"
      >
        <SelectGroup>
          <SelectLabel className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {t("common.language")}
          </SelectLabel>
          {supportedLocales.map((locale) => (
            <SelectItem
              key={locale}
              value={locale}
              className="cursor-pointer rounded-lg py-1.5 pr-8 pl-2"
            >
              <span className="flex w-full items-center justify-between gap-3">
                <span>{t(`languages.${locale}`)}</span>
                <span
                  aria-hidden="true"
                  className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  {locale}
                </span>
              </span>
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
