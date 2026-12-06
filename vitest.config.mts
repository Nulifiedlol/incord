import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    // Starting a local PostgreSQL cluster takes several seconds on Windows.
    hookTimeout: 120_000,
    testTimeout: 30_000,
  },
});
