import type { Config } from "tailwindcss";
import ltddPreset from "./src/styles/ltdd-tailwind-preset.cjs";

const spacing = Object.fromEntries(
  Array.from({ length: 10 }, (_, index) => [String(index + 1), `var(--space-${index + 1})`]),
);

const config: Config = {
  presets: [ltddPreset],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "var(--color-bg)",
        surface: "var(--color-surface)",
        "surface-2": "var(--color-surface-2)",
        text: "var(--color-text)",
        muted: "var(--color-text-muted)",
        disabled: "var(--color-text-disabled)",
        border: "var(--color-border)",
        primary: "var(--color-primary)",
        "on-primary": "var(--color-on-primary)",
        success: "var(--color-success)",
        "on-success": "var(--color-on-success)",
        danger: "var(--color-danger)",
        "on-danger": "var(--color-on-danger)",
        "danger-text": "var(--color-danger-text)",
        focus: "var(--color-focus)",
        whatsapp: "var(--color-whatsapp)",
      },
      spacing,
      aspectRatio: { "4-5": "4 / 5", "16-9": "16 / 9", "3-4": "3 / 4" },
      fontFamily: {
        display: ["var(--font-display)"],
        heading: ["var(--font-heading)"],
        body: ["var(--font-body)"],
      },
      fontSize: {
        h1: "var(--text-h1)",
        h2: "var(--text-h2)",
        h3: "var(--text-h3)",
        h4: "var(--text-h4)",
        "body-l": "var(--text-body-l)",
        body: "var(--text-body)",
        small: "var(--text-small)",
      },
      lineHeight: {
        tight: "var(--leading-tight)",
        heading: "var(--leading-heading)",
        body: "var(--leading-body)",
      },
      borderRadius: {
        pill: "var(--radius-pill)",
      },
      gridTemplateColumns: {
        admin: "15rem minmax(0, 1fr)",
      },
      boxShadow: {
        "nav-active": "inset 3px 0 0 var(--color-primary)",
      },
    },
  },
  plugins: [],
};

export default config;
