import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import crypto from "crypto";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ler version.json para injetar na build
let versionInfo = {
  version: "0.0.0",
  buildTime: new Date().toISOString(),
  buildHash: "dev",
};

try {
  const versionFile = path.join(__dirname, "version.json");
  if (fs.existsSync(versionFile)) {
    versionInfo = JSON.parse(fs.readFileSync(versionFile, "utf-8"));
  }
} catch (err) {
  console.warn("⚠️ Aviso: Não foi possível ler version.json");
}

// Gerar hash único para cache busting em dev
const buildHash = crypto.createHash("md5").update(JSON.stringify(versionInfo)).digest("hex").substring(0, 8);

export default defineConfig({
  plugins: [react(), tailwindcss()],
  envDir: "./src",
  define: {
    __APP_VERSION__: JSON.stringify(versionInfo.version),
    __BUILD_TIME__: JSON.stringify(versionInfo.buildTime),
    __BUILD_HASH__: JSON.stringify(buildHash),
  },
  server: {
    host: "0.0.0.0",
    port: 5173,
    allowedHosts: ["app.apto.com.br", "apto.com.br", ".netlify.app", "app.skillsetconsultoria.com", ".auroraclin.com.br", "localhost", "127.0.0.1"],
    hmr: {
      protocol: 'ws',
      host: 'localhost',
      port: 5173,
    },
    // Desabilitar cache de HTTP em dev
    middlewareMode: false,
  },
  preview: {
    host: "0.0.0.0",
    port: 5173,
    allowedHosts: ["app.apto.com.br", "apto.com.br", ".netlify.app", "app.skillsetconsultoria.com", ".auroraclin.com.br", "localhost", "127.0.0.1"],
  },
  build: {
    // Gerar manifest.json para rastreamento de assets
    manifest: true,
    // Ativar source maps em produção (opcional, para debugging)
    sourcemap: false,
    // Otimizar chunks
    rollupOptions: {
      output: {
        // Adicionar hash aos arquivos para cache busting
        entryFileNames: `assets/[name].[hash:8].js`,
        chunkFileNames: `assets/[name].[hash:8].js`,
        assetFileNames: `assets/[name].[hash:8][extname]`,
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('react-dom') || id.includes('react-router-dom')) {
              return 'vendor-react';
            }
            if (id.includes('lucide-react')) {
              return 'vendor-icons';
            }
            if (id.includes('@radix-ui')) {
              return 'vendor-radix';
            }
          }
        },
        // Diretório de saída
        dir: "dist",
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
