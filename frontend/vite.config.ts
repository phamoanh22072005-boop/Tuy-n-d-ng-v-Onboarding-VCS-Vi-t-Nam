import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    strictPort: true,
    allowedHosts: true,
    proxy: { "/api": "http://127.0.0.1:4000" },
  },
  preview: { port: 3000, strictPort: true, allowedHosts: true, proxy: { "/api": "http://127.0.0.1:4000" } },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks: {
          charts: ["recharts"],
          forms: ["react-hook-form", "@hookform/resolvers", "zod"],
          icons: ["lucide-react"],
        },
      },
    },
  },
});
