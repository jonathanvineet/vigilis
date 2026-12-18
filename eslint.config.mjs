import tseslint from "typescript-eslint";
import nextPlugin from "@next/eslint-plugin-next";
import { fileURLToPath } from "node:url";

export default tseslint.config(
  { ignores: ["**/node_modules/**", "**/dist/**", "**/.next/**", "**/generated/**"] },
  ...tseslint.configs.recommended,
  { plugins: { "@next/next": nextPlugin } },
  {
    files: ["**/app/**/*.{ts,tsx}"],
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs["core-web-vitals"].rules,
      "@next/next/no-html-link-for-pages": "off",
    },
    settings: { next: { rootDir: fileURLToPath(new URL("./apps/demo/", import.meta.url)) } },
  },
);
