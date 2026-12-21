# Oniya Agent Studio

100% local, privacy-first AI Agent Studio built with **Oniya Core v0.5.2** (`@oniya-labs/ui`) and **`@nio-labs/web-sdk`** (**Mink XS / Mink S / Mink 1.5B**).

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

## Build

```sh
npm run build
```

> **Hosting note:** For multi-threaded WASM fallback and browser `.gguf` downloads, serve with `Cross-Origin-Opener-Policy: same-origin` / `Cross-Origin-Embedder-Policy: require-corp` and host weights on a CORS-enabled origin (see `@nio-labs/web-sdk` README).
