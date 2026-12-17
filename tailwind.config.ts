import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        plum: {
          950: "#1D0533",
          900: "#2E094E",
          800: "#42116E",
          700: "#5B1E91",
          600: "#732EB0",
          500: "#8F47D1",
        },
        lavender: {
          50: "#FAF7FD",
          100: "#F3ECFA",
          200: "#E6D8F6",
          300: "#D2B8EF",
          400: "#B88CE3",
        },
        gold: {
          50: "#FDF9EC",
          100: "#F8ECC7",
          300: "#E8CA72",
          400: "#D4AF37",
          500: "#B89122",
          600: "#947218",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "'Cormorant Garamond'", "Georgia", "serif"],
        sans: ["var(--font-sans)", "'Plus Jakarta Sans'", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 10px 30px -10px rgba(46, 9, 78, 0.08)",
        "card-hover": "0 20px 45px -12px rgba(46, 9, 78, 0.16)",
        gold: "0 8px 24px -6px rgba(212, 175, 55, 0.28)",
      },
      backgroundImage: {
        "royal-gradient":
          "linear-gradient(135deg, #1D0533 0%, #3B0B63 55%, #5B1E91 100%)",
        "gold-sheen":
          "linear-gradient(135deg, #D4AF37 0%, #F1D77A 50%, #B89122 100%)",
      },
    },
  },
  plugins: [],
};

export default config;
