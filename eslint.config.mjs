import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

export default defineConfig([
  // Next loads the ESM accessibility fork as a namespace. ESLint needs its default export.
  ...nextVitals.map((config) => {
    const a11y = config.plugins?.["jsx-a11y"];
    return a11y?.default
      ? { ...config, plugins: { ...config.plugins, "jsx-a11y": a11y.default } }
      : config;
  }),
  ...nextTypeScript,
  {
    files: ["**/*.{ts,tsx,mts,cts}"],
    rules: {
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { prefer: "type-imports", fixStyle: "separate-type-imports" },
      ],
    },
  },
  prettier,
  globalIgnores([
    ".reports/**",
    ".pnpm-store/**",
    ".pnpm-cache/**",
    "playwright-report/**",
    "test-results/**",
    "coverage/**",
  ]),
]);
