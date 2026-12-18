import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier/flat";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import tseslint from "typescript-eslint";

// Backend-only (API) projekt: nincs React/JSX, ezért az eslint-config-next helyett
// (ami az ESLint 10-et még hivatalosan nem támogató react/jsx-a11y/import pluginokat húzza be)
// a natívan ESLint 10 kompatibilis @eslint/js + typescript-eslint párost használjuk.
const eslintConfig = defineConfig([
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    ".claude/**",
    // Prisma által generált állományok
    "prisma/contract.d.ts",
    "prisma/contract.json",
    // db init / db update által írt helyi állapotfájlok (snapshotok generált contract.d.ts-sel)
    "migrations/**",
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  prettier,
  {
    files: ["**/*.{js,mjs,cjs,ts,mts,cts}"],
    plugins: {
      "simple-import-sort": simpleImportSort,
    },
    rules: {
      "simple-import-sort/imports": "warn",
      "simple-import-sort/exports": "warn",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", destructuredArrayIgnorePattern: "^_" },
      ],
      "@typescript-eslint/explicit-function-return-type": "off",
      "@typescript-eslint/no-explicit-any": "off",
      // Kód tisztaság:
      "no-console": "warn",
      "no-var": "error",
      "prefer-const": "error",
      eqeqeq: "error",
    },
  },
]);

export default eslintConfig;
