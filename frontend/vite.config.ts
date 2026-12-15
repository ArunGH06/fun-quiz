import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // bind 0.0.0.0 so phones on the same Wi-Fi can reach the dev server
    proxy: {
      // xfwd passes on each visitor's real address, so one person's wrong
      // passcodes don't lock out everybody.
      "/api": { target: "http://localhost:8000", xfwd: true },
      "/socket.io": { target: "http://localhost:8000", ws: true, xfwd: true },
    },
  },
  test: { environment: "jsdom", globals: true, setupFiles: "./src/test/setup.ts" },
});

