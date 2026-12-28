/** @type {import('tailwindcss').Config} */
module.exports = {
  // Tailwind는 Windows 디자인에서만 쓴다 (android/ios는 각자의 CSS)
  content: ["./src/components/**/*.{js,ts,jsx,tsx,mdx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        fg: "var(--text)",
        fg2: "var(--text-2)",
        fg3: "var(--text-3)",
        accent: "var(--accent)",
        surface: "var(--surface)",
        surface2: "var(--surface-2)",
        card: "var(--card)",
        chrome: "var(--chrome)",
        stroke: "var(--stroke)",
        stroke2: "var(--stroke-2)",
        soft: "var(--stroke-soft)",
        hov: "var(--hover)",
        sel: "var(--sel)",
        danger: "var(--danger)",
        success: "var(--success)",
      },
      fontFamily: {
        display: "var(--font-display)",
      },
    },
  },
  plugins: [],
};
