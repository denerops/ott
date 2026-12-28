import { createHash } from "node:crypto";
import { cpSync, existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";

// Emits dist/sw.js from the template with a cache version derived from the
// bundle file names, so every deploy ships a byte-different service worker
// and the browser's update check picks it up. (Same pattern as mac-cifras/web.)
function serviceWorker(): Plugin {
  const template = readFileSync(new URL("./sw.js", import.meta.url), "utf8");
  return {
    name: "ott-service-worker",
    generateBundle(_options, bundle) {
      const names = Object.keys(bundle).sort();
      const version = createHash("sha256").update(names.join("\n")).digest("hex").slice(0, 12);
      const precache = ["./", "./manifest.webmanifest", "./icon.svg", "./icon-32.png", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./apple-touch-icon.png", ...names.filter((name) => name.startsWith("assets/")).map((name) => `./${name}`)];
      const source = template
        .replace("__BUILD_VERSION__", version)
        .replace("__PRECACHE_URLS__", JSON.stringify(precache));
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  };
}

// Serves the committed JSON snapshots (../docs/data, written by the Rust
// collector and versioned in the repo) at /data in dev, and copies them
// into dist/data at build time so the deployed site ships the same files.
function dadosCommitados(): Plugin {
  const origem = fileURLToPath(new URL("../docs/data", import.meta.url));
  return {
    name: "ott-dados-commitados",
    configureServer(server) {
      server.middlewares.use("/data", (req, res, next) => {
        const nome = (req.url ?? "").split("?")[0].replace(/^\//, "");
        if (!nome || nome.includes("..")) { next(); return; }
        try {
          const corpo = readFileSync(resolve(origem, nome));
          res.setHeader("content-type", "application/json");
          res.end(corpo);
        } catch {
          next();
        }
      });
    },
    closeBundle() {
      if (existsSync(origem)) {
        cpSync(origem, fileURLToPath(new URL("./dist/data", import.meta.url)), { recursive: true });
      }
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [serviceWorker(), dadosCommitados()],
});
