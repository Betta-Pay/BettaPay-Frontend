import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

jest.mock("next/headers", () => ({
  cookies: jest.fn(async () => ({
    get: () => undefined,
  })),
}));

jest.mock("next-themes", () => ({
  ThemeProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

jest.mock("@/components/ui", () => ({
  Toaster: () => null,
}));

jest.mock("@/components/providers/ConditionalAppProviders", () => ({
  ConditionalAppProviders: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

jest.mock("@/components/i18n/I18nProvider", () => ({
  I18nProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

jest.mock("@/components/i18n/TranslationCoveragePanel", () => ({
  TranslationCoveragePanel: () => null,
}));

jest.mock("@/components/layout/RouteProgress", () => ({
  __esModule: true,
  default: () => <div data-testid="mock-route-progress" />,
}));

jest.mock("@react-oauth/google", () => ({
  GoogleOAuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import RootLayout from "@/app/layout";

describe("RootLayout", () => {
  it("injects next/font/google variables on html and body and renders a high-contrast skip link", async () => {
    const element = await RootLayout({ children: <main id="main-content">Content</main> });
    const html = renderToStaticMarkup(element);

    expect(html).toContain("variable");
    expect(html).toMatch(/<html[^>]*class="[^"]*variable/);
    expect(html).toMatch(/<body[^>]*class="[^"]*variable/);
    expect(html).toContain('href="#main-content"');
    expect(html).toContain("focus:bg-primary");
    expect(html).toContain("focus:text-primary-foreground");
    expect(html).toContain("Skip to main content");
    expect(html).toContain('data-testid="mock-route-progress"');
  });
});
