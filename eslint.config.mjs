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
    // Doosre dev server ka build folder (port 4000 — dekho
    // next.config.ts ka `distDir`). ESLint apni ignore list rakhta hai,
    // .gitignore nahi padhta — isliye ise yahan alag se likhna padta
    // hai, warna lint compiled build files ko check karne lagta hai
    // aur sau-do-sau jhoothe errors deta hai.
    ".next-*/**",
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
