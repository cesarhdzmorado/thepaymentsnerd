import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Next compiles JSX with the automatic runtime; tests that render need the same.
  esbuild: { jsx: "automatic" },
  // Same alias as tsconfig.json, so tests can import modules that use it.
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)).replace(/\/$/, "") } },
});
