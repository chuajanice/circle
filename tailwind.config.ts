import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      keyframes: {
        up: { from: { opacity: "0", transform: "translateY(12px)" }, to: { opacity: "1", transform: "none" } },
        pop: { "0%,100%": { transform: "scale(1)" }, "50%": { transform: "scale(1.4)" } },
      },
      animation: { up: "up .4s ease-out both", pop: "pop .3s ease-out" },
    },
  },
} satisfies Config;
