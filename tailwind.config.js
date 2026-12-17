module.exports = {
  content: [
    "./correct-source.html",
    "./www/index.html"
  ],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        sans: ["NutriCairo", "Tahoma", "Arial", "sans-serif"],
        en: ["NutriCairo", "Arial", "sans-serif"]
      },
      colors: {
        brand: {
          50: "rgb(var(--brand-50) / <alpha-value>)",
          100: "rgb(var(--brand-100) / <alpha-value>)",
          200: "rgb(var(--brand-200) / <alpha-value>)",
          300: "rgb(var(--brand-300) / <alpha-value>)",
          400: "rgb(var(--brand-400) / <alpha-value>)",
          500: "rgb(var(--brand-500) / <alpha-value>)",
          600: "rgb(var(--brand-600) / <alpha-value>)",
          700: "rgb(var(--brand-700) / <alpha-value>)",
          800: "rgb(var(--brand-800) / <alpha-value>)",
          900: "rgb(var(--brand-900) / <alpha-value>)",
          950: "rgb(var(--brand-950) / <alpha-value>)"
        },
        darkbg: {
          950: "#060a12",
          900: "#0f172a",
          800: "#1e293b",
          700: "#334155"
        }
      }
    }
  },
  safelist: [
    { pattern: /(bg|text|border|ring|from|via|to)-(brand|darkbg)-(50|100|200|300|400|500|600|700|800|900|950)/, variants: ["hover", "dark"] },
    { pattern: /(bg|text|border)-(slate|emerald|sky|amber|rose|orange|red|blue|teal|indigo|purple|violet|cyan|yellow)-(50|100|200|300|400|500|600|700|800|900|950)/, variants: ["hover", "dark"] }
  ],
  plugins: []
};
