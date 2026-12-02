import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

// Repo root, computed here (Node context) because import.meta.url is not a file: URL inside jsdom tests.
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // Absolute local path: test mode only, so it can never be inlined into a production build.
  define: mode === "test" ? { __REPO_ROOT__: JSON.stringify(REPO_ROOT) } : {},
  test: {
    environment: "jsdom",
    // Test-time env. Every test file sees this as import.meta.env.VITE_API_URL,
    // so api.js reads the same value it would from .env in dev/prod.
    env: { VITE_API_URL: "https://api.example.test" },
  },
}));
