import tsParser from "@typescript-eslint/parser";

// Correctness rules apply to all source, scripts and tests. TypeScript checks
// names/types separately; formatting and legacy dead-code cleanup are not gates.
export default [
  { ignores: ["**/node_modules/**", ".next/**", "out/**", ".vercel/**", "next-env.d.ts"] },
  {
    files: ["**/*.{js,cjs,mjs,ts,tsx}"],
    languageOptions: { ecmaVersion: "latest", sourceType: "module" },
    linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: "error" },
    rules: {
      "constructor-super": "error",
      "for-direction": "error",
      "no-async-promise-executor": "error",
      "no-compare-neg-zero": "error",
      "no-cond-assign": ["error", "always"],
      "no-constant-binary-expression": "error",
      "no-dupe-args": "error",
      "no-dupe-else-if": "error",
      "no-duplicate-case": "error",
      "no-loss-of-precision": "error",
      "no-self-assign": "error",
      "no-setter-return": "error",
      "no-sparse-arrays": "error",
      "no-this-before-super": "error",
      "no-unexpected-multiline": "error",
      "no-unreachable": "error",
      "no-unsafe-finally": "error",
      "no-unsafe-negation": "error",
      "use-isnan": "error",
      "valid-typeof": "error"
    }
  },
  { files: ["**/*.{ts,tsx}"], languageOptions: { parser: tsParser } },
  { files: ["**/*.cjs"], languageOptions: { sourceType: "commonjs" } }
];
