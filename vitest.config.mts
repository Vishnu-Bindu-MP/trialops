import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Test settings: run files in /tests, and let "@/lib/..." work like it does in the app
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});