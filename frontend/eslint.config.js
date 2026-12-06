import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "node_modules"] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    // the typing core has to stay framework free, so it cant touch the dom or import from the ui
    files: ["src/core/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", { patterns: ["../ui/*", "../main"] }],
      "no-restricted-globals": ["error", "document", "window", "localStorage", "performance"],
    },
  },
);
