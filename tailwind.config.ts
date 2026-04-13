import type { Config } from "tailwindcss";

export default {
  content: [
    "entrypoints/**/*.{ts,tsx,html}",
    "components/**/*.tsx",
    "lib/**/*.ts",
  ],
} satisfies Config;
