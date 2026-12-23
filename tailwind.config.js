/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#0C0D0F",
        surface: "#14161A",
        raised: "#181B20",
        inset: "#0F1114",
        console: "#0A0B0D",
        border: "#22252B",
        "border-strong": "#30343C",
        text: "#E6E8EC",
        muted: "#8B929E",
        faint: "#5E6673",
        accent: "#3B82F6",
        success: "#22C55E",
        warning: "#F59E0B",
        danger: "#EF4444",
      },
      fontFamily: {
        sans: ['"Inter Variable"', "Inter", '"Segoe UI"', "sans-serif"],
        mono: ['"JetBrains Mono Variable"', '"JetBrains Mono"', '"Cascadia Mono"', "Consolas", "monospace"],
      },
      fontSize: {
        "2xs": ["11px", { lineHeight: "15px" }],
        xs: ["12px", { lineHeight: "17px" }],
        sm: ["13px", { lineHeight: "19px" }],
        base: ["14px", { lineHeight: "21px" }],
        lg: ["16px", { lineHeight: "22px" }],
        xl: ["20px", { lineHeight: "26px" }],
        "2xl": ["24px", { lineHeight: "30px" }],
      },
      borderRadius: {
        sm: "3px",
        DEFAULT: "4px",
        md: "5px",
        lg: "6px",
      },
      transitionDuration: {
        DEFAULT: "120ms",
      },
      boxShadow: {
        none: "none",
      },
    },
  },
  plugins: [],
};
