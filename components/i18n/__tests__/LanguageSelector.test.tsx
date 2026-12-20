import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => "/en/dashboard",
}));

import { I18nProvider } from "../I18nProvider";
import { LanguageSelector } from "../LanguageSelector";
import { localeStorageKey } from "@/lib/i18n/config";

describe("LanguageSelector", () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockPush.mockClear();
  });

  it("renders a styled Base UI Select with locale label and badge", async () => {
    render(
      <I18nProvider>
        <LanguageSelector />
      </I18nProvider>,
    );

    const trigger = await screen.findByRole("combobox", { name: "Language" });
    expect(trigger).toBeInTheDocument();
    expect(trigger).toHaveTextContent("English");
    expect(screen.getByTestId("language-locale-badge")).toHaveTextContent("en");
  });

  it("switches language, updates locale badge/route, and persists the preference", async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider>
        <LanguageSelector />
      </I18nProvider>,
    );

    const trigger = await screen.findByRole("combobox", { name: "Language" });
    await user.click(trigger);

    const frenchOption = await screen.findByRole("option", { name: /French/i });
    await user.click(frenchOption);

    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: "Langue" })).toHaveTextContent("Français"),
    );
    expect(screen.getByTestId("language-locale-badge")).toHaveTextContent("fr");
    expect(window.localStorage.getItem(localeStorageKey)).toBe("fr");
    expect(document.documentElement.lang).toBe("fr");
    expect(document.documentElement.dir).toBe("ltr");
    expect(mockPush).toHaveBeenCalledWith("/fr/dashboard");
  });

  it("supports keyboard navigation through the Select options", async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider>
        <LanguageSelector />
      </I18nProvider>,
    );

    const trigger = await screen.findByRole("combobox", { name: "Language" });
    trigger.focus();
    await user.keyboard("{Enter}");

    const options = await screen.findAllByRole("option");
    expect(options.length).toBeGreaterThanOrEqual(4);

    await user.keyboard("{ArrowDown}{Enter}");

    await waitFor(() => {
      expect(window.localStorage.getItem(localeStorageKey)).not.toBeNull();
    });
  });
});
