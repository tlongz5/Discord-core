/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        twilight: {
          950: "#0B0C1A",
          900: "#0F1021",
          800: "#161830",
          700: "#1F2242",
          600: "#2C3058",
        },
        cream: {
          50: "#FFFDFB",
          100: "#FFF9F5",
          200: "#F9EFE8",
          300: "#EFE0D6",
        },
        coral: {
          400: "#FF85A0",
          500: "#FF6B8B",
          600: "#F04E72",
        },
        mint: {
          300: "#5EEAD4",
          400: "#2DD4BF",
          500: "#14B8A6",
        },
        amberwarm: {
          400: "#FBBF24",
          500: "#F59E0B",
        },
      },
      fontFamily: {
        sans: ["'Plus Jakarta Sans'", "'Be Vietnam Pro'", "system-ui", "-apple-system", "sans-serif"],
      },
      boxShadow: {
        bento: "0 16px 40px -16px rgba(6, 7, 20, 0.55), inset 0 1px 0 0 rgba(255, 255, 255, 0.08)",
        "bento-light": "0 16px 36px -18px rgba(120, 82, 70, 0.22), inset 0 1px 0 0 rgba(255, 255, 255, 0.75)",
        "glow-mint": "0 0 0 3px rgba(45, 212, 191, 0.55), 0 0 24px rgba(45, 212, 191, 0.45)",
        "glow-coral": "0 0 0 2px rgba(255, 107, 139, 0.45), 0 0 20px rgba(255, 107, 139, 0.3)",
      },
    },
  },
  plugins: [],
};
