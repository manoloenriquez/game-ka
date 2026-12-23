import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
      "server-only": fileURLToPath(new URL("./tests/unit/empty.ts", import.meta.url)),
    },
  },
  // A non-Manila timezone on purpose: any UTC/local mixup fails loudly.
  test: { include: ["tests/unit/**/*.test.ts"], env: { TZ: "America/Los_Angeles" }, testTimeout: 30_000, hookTimeout: 60_000 },
});
