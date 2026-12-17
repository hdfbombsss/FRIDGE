import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";

const externalUrl = process.env.PLAYWRIGHT_BASE_URL;
const baseURL = externalUrl || "http://127.0.0.1:8000";

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
  },
  webServer: externalUrl ? undefined : {
    cwd: fileURLToPath(new URL("../", import.meta.url)),
    command: "python -m flask --app fridge run --port 8000 --no-reload",
    url: `${baseURL}/healthz`,
    timeout: 30_000,
  },
});
