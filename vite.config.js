import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { defineConfig } from "vite";

const coopCoepHeaders = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "credentialless",
};

function nioModelProxyPlugin() {
  const modelsDir = path.join(os.homedir(), ".nioxs", "models");
  const wllamaEsmDir = path.resolve(process.cwd(), "node_modules/@wllama/wllama/esm");
  const attach = (middlewares) => {
    middlewares.use("/wasm", (req, res, next) => {
      const rel = decodeURIComponent((req.url || "").split("?")[0] || "").replace(/^\/+/, "");
      if (!rel || rel.includes("..")) return next();
      const filePath = path.join(wllamaEsmDir, rel);
      if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) return next();
      res.setHeader("Content-Type", "application/wasm");
      res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
      fs.createReadStream(filePath).pipe(res);
    });
    middlewares.use("/gh-models", async (req, res, next) => {
      const rel = (req.url || "").replace(/^\/+/, "");
      if (!rel || rel.includes("..")) return next();
      const target = `https://github.com/nio-labs/nio-xs-models/releases/${rel}`;
      try {
        const upstream = await fetch(target, { redirect: "follow" });
        if (!upstream.ok || !upstream.body) {
          res.statusCode = upstream.status || 502;
          res.end(`GitHub Release fetch failed (${upstream.status}): ${target}`);
          return;
        }
        res.statusCode = 200;
        res.setHeader("Content-Type", "application/octet-stream");
        const len = upstream.headers.get("content-length");
        if (len) res.setHeader("Content-Length", len);
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
        Readable.fromWeb(upstream.body).pipe(res);
      } catch (err) {
        res.statusCode = 502;
        res.end(`GitHub Release proxy error: ${err?.message || err}`);
      }
    });

    middlewares.use("/local-models", (req, res, next) => {
      const rel = decodeURIComponent((req.url || "").split("?")[0] || "").replace(/^\/+/, "");
      if (!rel || rel.includes("..")) return next();
      const filePath = path.join(modelsDir, rel);
      if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        res.statusCode = 404;
        res.end(`Local model not found: ${filePath}`);
        return;
      }
      const stat = fs.statSync(filePath);
      res.setHeader("Content-Type", "application/octet-stream");
      res.setHeader("Content-Length", String(stat.size));
      res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
      fs.createReadStream(filePath).pipe(res);
    });
  };
  return {
    name: "nio-model-proxy",
    configureServer: (s) => attach(s.middlewares),
    configurePreviewServer: (s) => attach(s.middlewares),
  };
}

export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? "/agent-studio/" : "/",
  plugins: [nioModelProxyPlugin()],
  server: { headers: coopCoepHeaders },
  preview: { headers: coopCoepHeaders },
  optimizeDeps: { exclude: ["@wllama/wllama"] },
});
