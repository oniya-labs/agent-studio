# Oniya Agent Studio

100% local, privacy-first AI Agent Studio built with **Oniya Core v0.5.2** (`@oniya-labs/ui`) and **`@nio-labs/web-sdk`** (**Mink XS / Mink S / Mink 1.5B**).

**Live Demo:** [https://oniya-labs.github.io/agent-studio/](https://oniya-labs.github.io/agent-studio/) *(zero-install Demo Mode works immediately in any modern browser)*

## Tech Stack

| Layer | Technology |
| --- | --- |
| **UI Framework** | **Oniya Core v0.5.2** (`@oniya-labs/ui`) — zero-JS core CSS, 9 signature themes (`oniya-themes.css`), icons, `oniya.js` |
| **Agent Streaming & Spec** | `oniya-stream.js` (SSE replay & live streaming) · `oniya-spec.js` (safe JSON-to-UI rendering) |
| **Local AI Runtime** | **`@nio-labs/web-sdk`** (`^0.5.18`) — Mink XS / Mink S / Mink 1.5B |
| **Inference Backend** | **`@wllama/wllama`** (`^2.3.5`) — WebGPU with WASM SIMD fallback |
| **Local Storage** | OPFS / IndexedDB (model weights & episodic memory via `/teach`) |
| **Build & Dev** | **Vite 6** (COOP/COEP headers + local model/WASM proxy middleware) |
| **Validation & Hosting** | GitHub Actions CI (`vite build` + `oniya validate`) · GitHub Pages |

## Features

- **Zero API keys** — runs directly in the browser via WebGPU (with WASM SIMD fallback).
- **Zero-install Demo Mode** — scripted SSE replay via `oniya-stream.js` so anyone can preview immediately.
- **Model check & download progress** — uses `engine.catalog()` and `engine.pull(tierId, onProgress)` into OPFS / IndexedDB.
- **Live JSON-to-UI preview** — safely renders structured specs via `oniya-spec.js`.
- **All 9 Oniya Signature Themes** — `minimal`, `classic`, `arcade`, `comic`, `cyberpunk`, `glass`, `pastel`, `terminal`, `nordic`.
- **Episodic Memory (`/teach`) drawer** — persists facts locally via `engine.teach(trigger, fact)`.

## Run Locally

```sh
npm install
npm run dev
```

## Build & Validate

```sh
npm run build
npx @oniya-labs/ui validate index.html
```

> **Note on `oniya.toml` vs `vite.config.js`:** `npm run dev` and `npm run build` use **Vite** (with COOP/COEP headers and local model/WASM proxy middleware in `vite.config.js`). `oniya.toml` declares the Oniya project metadata, theme defaults, and router conventions used by Oniya tooling.

> **Hosting note:** For multi-threaded WASM fallback and browser `.gguf` downloads, serve with `Cross-Origin-Opener-Policy: same-origin` / `Cross-Origin-Embedder-Policy: credentialless` (or `require-corp`) and host weights on a CORS-enabled origin (see `@nio-labs/web-sdk` README). On GitHub Pages, Demo Mode works out of the box.

## License

MIT © 2026 Oniya Labs — see [LICENSE](./LICENSE).
