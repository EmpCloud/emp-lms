import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig(({ mode }) => {
  const envDir = path.resolve(__dirname, "../..");
  const env = loadEnv(mode, envDir, "");
  const apiTarget = env.VITE_API_PROXY_TARGET || `http://127.0.0.1:${env.PORT || "6021"}`;

  return {
    plugins: [react()],
    envDir,
    build: {
      rollupOptions: {
        output: {
          // Cache the framework independently of application and translation edits.
          manualChunks(id) {
            if (/\/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id)) {
              return "framework";
            }
          },
        },
      },
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
        "@shared": path.resolve(__dirname, "../shared/src"),
      },
    },
    server: {
      port: 5183,
      allowedHosts: true,
      proxy: {
        "/api": {
          target: apiTarget,
          changeOrigin: true,
          configure(proxy) {
            proxy.on("error", (_error, req, res) => {
              if (!("writeHead" in res) || res.headersSent) return;
              res.writeHead(503, { "Content-Type": "application/json" });
              res.end(JSON.stringify({
                success: false,
                error: {
                  code: "LMS_API_UNAVAILABLE",
                  message: `The LMS API at ${apiTarget} is unavailable. Start MySQL and the LMS server, then retry ${req.method} ${req.url}.`,
                },
              }));
            });
          },
        },
      },
    },
  };
});
