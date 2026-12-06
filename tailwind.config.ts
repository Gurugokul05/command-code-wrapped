import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        pixel: ["var(--font-pixel)", "ui-monospace", "monospace"],
        term: ["var(--font-term)", "ui-monospace", "monospace"],
        sans: ["var(--font-term)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
