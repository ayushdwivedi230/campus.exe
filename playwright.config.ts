import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.ts",
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: "http://localhost:4285",
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    headless: true,
  },
  webServer: [{
    command: "npm run preview -- --host localhost --port 4285 --strictPort",
    url: "http://localhost:4285",
    reuseExistingServer: true,
  },{command:'npm run dev -- --host localhost --port 4286 --strictPort',url:'http://localhost:4286',reuseExistingServer:true}],
});
