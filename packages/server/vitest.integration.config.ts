import { defineConfig } from "vitest/config";
import { resolve } from "node:path";
import dotenv from "dotenv";

dotenv.config({ path: resolve(__dirname, "../../.env") });
export default defineConfig({
  test: {
    include: ["integration/**/*.test.ts"],
    environment: "node",
    pool: "forks",
    setupFiles: ["./integration/setup.ts"],
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 60000,
  },
});
