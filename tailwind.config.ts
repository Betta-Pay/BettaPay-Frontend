import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      // Tailwind 3 ships no `aria-invalid:` variant; the form primitives rely on it.
      aria: {
        invalid: 'invalid="true"',
      },
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        card: {
          DEFAULT: "var(--card)",
          foreground: "var(--card-foreground)",
        },
        popover: {
          DEFAULT: "var(--popover)",
          foreground: "var(--popover-foreground)",
        },
        primary: {
          DEFAULT: "var(--primary)",
          hover: "var(--primary-hover)",
          foreground: "var(--primary-foreground)",
        },
        secondary: {
          DEFAULT: "var(--secondary)",
          foreground: "var(--secondary-foreground)",
        },
        muted: {
          DEFAULT: "var(--muted)",
          foreground: "var(--muted-foreground)",
        },
        accent: {
          DEFAULT: "var(--accent)",
          foreground: "var(--accent-foreground)",
        },
        destructive: {
          DEFAULT: "var(--destructive)",
          foreground: "var(--destructive-foreground)",
        },
        success: {
          DEFAULT: "var(--success)",
          foreground: "var(--success-foreground)",
        },
        warning: {
          DEFAULT: "var(--warning)",
          foreground: "var(--warning-foreground)",
        },
        info: {
          DEFAULT: "var(--info)",
          foreground: "var(--info-foreground)",
        },
        // Status badge palette. Opaque fg/bg/border triples per status level so
        // badge contrast is exact and verifiable — see app/globals.css and
        // lib/status/palette.ts.
        status: {
          ok: {
            DEFAULT: "var(--status-ok-fg)",
            bg: "var(--status-ok-bg)",
            border: "var(--status-ok-border)",
          },
          warn: {
            DEFAULT: "var(--status-warn-fg)",
            bg: "var(--status-warn-bg)",
            border: "var(--status-warn-border)",
          },
          down: {
            DEFAULT: "var(--status-down-fg)",
            bg: "var(--status-down-bg)",
            border: "var(--status-down-border)",
          },
          info: {
            DEFAULT: "var(--status-info-fg)",
            bg: "var(--status-info-bg)",
            border: "var(--status-info-border)",
          },
          progress: {
            DEFAULT: "var(--status-progress-fg)",
            bg: "var(--status-progress-bg)",
            border: "var(--status-progress-border)",
          },
          neutral: {
            DEFAULT: "var(--status-neutral-fg)",
            bg: "var(--status-neutral-bg)",
            border: "var(--status-neutral-border)",
          },
        },
        // Code panes: payload editors and response bodies.
        code: {
          DEFAULT: "var(--code-bg)",
          foreground: "var(--code-fg)",
          muted: "var(--code-muted)",
          border: "var(--code-border)",
        },
        border: "var(--border)",
        input: "var(--input)",
        ring: "var(--ring)",
        chart: {
          "1": "var(--chart-1)",
          "2": "var(--chart-2)",
          "3": "var(--chart-3)",
          "4": "var(--chart-4)",
          "5": "var(--chart-5)",
        },
        sidebar: {
          DEFAULT: "var(--sidebar)",
          foreground: "var(--sidebar-foreground)",
          primary: "var(--sidebar-primary)",
          "primary-foreground": "var(--sidebar-primary-foreground)",
          accent: "var(--sidebar-accent)",
          "accent-foreground": "var(--sidebar-accent-foreground)",
          border: "var(--sidebar-border)",
          ring: "var(--sidebar-ring)",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      ringWidth: {
        "3": "3px",
      },
      boxShadow: {
        xs: "var(--shadow-xs)",
        card: "var(--shadow-card)",
        "card-hover": "var(--shadow-card-hover)",
        button: "var(--shadow-button)",
        dropdown: "var(--shadow-dropdown)",
        popover: "var(--shadow-dropdown)",
        glow: "var(--shadow-glow)",
        "glow-hover": "var(--shadow-glow-hover)",
        "nav-bottom": "var(--shadow-nav-bottom)",
        "surface-xl": "var(--shadow-xl)",
      },
      fontFamily: {
        // Resolves the `font-sans` utility for body text.
        // Reads from the --font-body CSS variable set by next/font/google (DM Sans),
        // with a clean system-ui fallback.
        sans: ["var(--font-body)", "system-ui", "sans-serif"],
        // Resolves the `font-heading` utility used in card.tsx and dialog.tsx.
        // Reads from the --font-heading CSS variable set by next/font/google (Fraunces),
        // with a safe serif fallback.
        heading: ["var(--font-heading)", "Georgia", "serif"],
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
export default config;
