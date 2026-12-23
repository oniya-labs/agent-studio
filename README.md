# Oniya Agent Studio

100% local, privacy-first AI Agent Studio built with **Oniya Core v0.7.1** (`@oniya-labs/ui` via `unpkg`) and **`@nio-labs/web-sdk`** (**Mink XS / Mink S / Mink 1.5B**).

**Live Demo:** [https://oniya-labs.github.io/agent-studio/](https://oniya-labs.github.io/agent-studio/) *(zero-install Demo Mode works immediately in any modern browser)*

![Oniya Agent Studio Preview](./docs/preview.png)

## Tech Stack

| Layer | Technology |
| --- | --- |
| **UI Framework** | **Oniya Core v0.7.1** (`@oniya-labs/ui` via `unpkg`) — zero-JS core CSS, 18 signature themes (`oniya-themes.css`), icons, `oniya.js` |
| **Agent Streaming & Spec** | `oniya-stream.js` (SSE replay & live streaming) · `oniya-spec.js` (safe JSON-to-UI rendering) |
| **Local AI Runtime** | **`@nio-labs/web-sdk`** (`^0.5.23` via `importmap` + `unpkg`) — Mink XS / Mink S / Mink 1.5B |
| **Inference Backend** | **`@wllama/wllama`** (`^2.3.5` via `unpkg`) — WebGPU with WASM SIMD fallback |
| **Local Storage** | OPFS / IndexedDB (model weights & episodic memory via `/teach`) |
| **Build & Dev** | **Oniya CLI (`oniya dev`)** zero-Node static + `unpkg` ESM, or optional **Vite 6** (for local `/gh-models` & `/local-models` proxy) |
| **Validation & Hosting** | GitHub Actions CI (`vite build` + `oniya validate`) · GitHub Pages |

## Features

- **Zero API keys** — runs directly in the browser via WebGPU (with WASM SIMD fallback).
- **Zero-install Demo Mode** — scripted SSE replay via `oniya-stream.js` so anyone can preview immediately.
- **Model check & download progress** — uses `engine.catalog()` and `engine.pull(tierId, onProgress)` into OPFS / IndexedDB.
- **Live JSON-to-UI preview** — safely renders structured specs via `oniya-spec.js`.
- **All 18 Oniya Signature Themes** — `minimal`, `classic`, `arcade`, `comic`, `cyberpunk`, `glass`, `pastel`, `terminal`, `nordic`, `obsidian`, `swiss`, `espresso`, `matcha`, `ocean`, `brutal`, `blueprint`, `platinum`, `newspaper`.
- **Episodic Memory (`/teach`) drawer** — persists facts locally via `engine.teach(trigger, fact)`.

## Run Locally

### Zero-Node (Oniya CLI + `unpkg`)

```sh
oniya dev --port 5173
```

### Optional Vite Dev Server (with local `/gh-models` & `/local-models` proxy)

```sh
npm install
npm run dev
```

## Validate

```sh
oniya validate index.html
```

> **Note on `oniya.toml` vs `vite.config.js`:** `npm run dev` and `npm run build` use **Vite** (with COOP/COEP headers and local model/WASM proxy middleware in `vite.config.js`). `oniya.toml` declares the Oniya project metadata, theme defaults, and router conventions used by Oniya tooling.

> **Hosting note:** For multi-threaded WASM fallback and browser `.gguf` downloads, serve with `Cross-Origin-Opener-Policy: same-origin` / `Cross-Origin-Embedder-Policy: credentialless` (or `require-corp`) and host weights on a CORS-enabled origin (see `@nio-labs/web-sdk` README). On GitHub Pages, Demo Mode works out of the box.

## License

MIT © 2026 Oniya Labs — see [LICENSE](./LICENSE).
