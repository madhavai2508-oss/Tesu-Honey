import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Ye app ka code nahi hai — Google Apps Script hai, jo aap apni sheet
    // mein paste karte ho. Wo Google ke runtime mein chalta hai, isliye
    // yahan ke rules uspe lagane ka koi matlab nahi.
    "docs/**",
  ]),
]);

export default eslintConfig;
