import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    // 5174, so it can run next to BuildTrack's frontend (5173)
    port: 5174,
    // Any request to /api/... is forwarded to the .NET API, so the frontend code
    // can always call "/api/..." without knowing where the API runs.
    proxy: {
      "/api": "http://localhost:5041"
    }
  }
});
