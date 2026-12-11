import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", "out/**", "public/vendor/**", "next-env.d.ts", "playwright-report/**", "test-results/**", "coverage/**", "android/app/src/main/assets/site/**", "android/**/build/**"]),
]);
