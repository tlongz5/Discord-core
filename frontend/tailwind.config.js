/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        twilight: {
          950: "#090A18",
          900: "#0E1024",
          800: "#151834",
          700: "#1F234A",
          600: "#2E3368",
          500: "#42498C",
        },
        cream: {
          50: "#FFFDFB",
          100: "#FFF8F3",
          200: "#F7ECE4",
          300: "#EBDDD2",
        },
        coral: {
          300: "#FFA3B8",
          400: "#FF829E",
          500: "#FF5E84",
          600: "#E6446B",
        },
        mint: {
          300: "#67F3DF",
          400: "#2DD4BF",
          500: "#14B8A6",
          600: "#0D9488",
        },
        amberwarm: {
          300: "#FCD34D",
          400: "#FBBF24",
          500: "#F59E0B",
        },
      },
      fontFamily: {
        sans: ["'Plus Jakarta Sans'", "'Be Vietnam Pro'", "system-ui", "-apple-system", "sans-serif"],
      },
      boxShadow: {
        bento: "0 20px 48px -16px rgba(5, 6, 18, 0.65), inset 0 1px 0 0 rgba(255, 255, 255, 0.11)",
        "bento-light": "0 18px 40px -16px rgba(108, 72, 62, 0.18), inset 0 1px 0 0 rgba(255, 255, 255, 0.88)",
        "glow-mint": "0 0 0 2px rgba(45, 212, 191, 0.55), 0 8px 24px -4px rgba(45, 212, 191, 0.42)",
        "glow-coral": "0 0 0 1.5px rgba(255, 94, 132, 0.45), 0 8px 22px -4px rgba(255, 94, 132, 0.38)",
        "glow-amber": "0 0 0 1.5px rgba(251, 191, 36, 0.45), 0 8px 20px -4px rgba(251, 191, 36, 0.3)",
      },
    },
  },
  plugins: [],
};
