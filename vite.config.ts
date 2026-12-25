import { defineConfig } from "vitest/config";

export default defineConfig({
  build: {
    // font-src 'self' blocks data: URIs, so never inline an asset (PRD, Hosting).
    assetsInlineLimit: 0,
    // Keep light-dark() and other modern CSS intact through minification (T-U06).
    cssTarget: ["chrome123", "firefox120", "safari17.5"],
  },
  test: {
    include: ["test/**/*.test.ts"],
    environment: "jsdom",
  },
});
