import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";
export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare({ remoteBindings: false, ...(process.env.SMARTSPEND_TEST_STATE ? {persistState:{path:process.env.SMARTSPEND_TEST_STATE}} : {}) })],
  optimizeDeps: { include: ["react", "react-dom/client", "zod", "papaparse", "xlsx", "pdfjs-dist"] },
  server: { host: "127.0.0.1", port: process.env.SMARTSPEND_TEST_STATE ? Number(process.env.SMARTSPEND_TEST_PORT??5175) : 5173, strictPort: true },
});
