import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/features/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#EEF6F9",
          100: "#D7EAF1",
          200: "#B2D6E3",
          300: "#7EB9CE",
          400: "#4795B3",
          500: "#1D7496",
          600: "#0E5A75",
          700: "#0B4F6C",
          800: "#093F56",
          900: "#083346",
        },
        surface: {
          canvas: "#F6F8FA",
          card: "#FFFFFF",
          subtle: "#F1F5F9",
          border: "#E2E8F0",
        },
        ink: {
          primary: "#0F172A",
          secondary: "#475569",
          muted: "#64748B",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "-apple-system", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px 0 rgba(15, 23, 42, 0.04)",
        "card-hover": "0 4px 12px -2px rgba(15, 23, 42, 0.06)",
      },
    },
  },
  plugins: [],
};

export default config;
