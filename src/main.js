// Oniya Agent Studio — Wires @nio-labs/web-sdk (Mink S / Mink 1.5B) + OniyaStream + OniyaSpec
// Falls back cleanly to Demo Mode when no local model is downloaded yet.

const DEMO_SPEC = {
  type: "card",
  title: "Edge Cluster Status",
  desc: "Rendered via OniyaSpec JSON-to-UI (zero raw innerHTML).",
  children: [
    {
      type: "grid",
      cols: 2,
      gap: 2,
      children: [
        { type: "stat", label: "Active RAM", value: "624 MB", badge: "Mink S", variant: "success" },
        { type: "stat", label: "UI CSS", value: "9.9 KB", badge: "gzipped", variant: "accent" },
      ],
    },
    { type: "alert", variant: "success", text: "All local checks passed via Oniya MCP." },
    { type: "button", variant: "primary", size: "sm", text: "Ping Local Node", toast: "Pong! 100% offline." },
  ],
};

const $ = (id) => document.getElementById(id);
const chatLog = $("chat-log");
const LORA_ADAPTERS = [
  {
    id: "oniyaspec",
    label: "OniyaSpec LoRA",
    file: "oniyaspec-lora.tar.gz",
    storageKey: "oniyaspec-lora-v4.tar.gz",
    version: "4",
    tiers: ["mink-s", "mink-1.5b"],
    defaultSelected: true,
  },
  // Add more standalone adapters here, e.g.:
  // { id: "mobile", label: "Mobile UI LoRA", file: "mobile-ui-lora.tar.gz", storageKey: "mobile-ui-lora-v1.tar.gz", version: "1", tiers: ["mink-s", "mink-1.5b"] },
];

const modelSelect = $("model-select");
const loraSelect = $("lora-select");
const backendSelect = $("backend-select");

function syncLoraOptions(tierId) {
  if (!loraSelect) return;
  const prev = loraSelect.value;
  const compatible = LORA_ADAPTERS.filter((a) => !a.tiers || a.tiers.includes(tierId));
  loraSelect.innerHTML = `<option value="none">No LoRA</option>`;
  for (const adapter of compatible) {
    const opt = document.createElement("option");
    opt.value = adapter.id;
    opt.textContent = adapter.label;
    loraSelect.appendChild(opt);
  }
  if (compatible.some((a) => a.id === prev)) {
    loraSelect.value = prev;
  } else {
    const def = compatible.find((a) => a.defaultSelected);
    loraSelect.value = def ? def.id : "none";
  }
  loraSelect.hidden = compatible.length === 0;
}
const presetSelect = $("preset-select");
const modelStatus = $("model-status");
const backendBadge = $("backend-badge");
const pullBtn = $("pull-btn");
const resetModelBtn = $("reset-model-btn");
const dlBanner = $("download-banner");
const dlLabel = $("download-label");
const dlPct = $("download-pct");
const dlBar = $("download-bar");
const specPreview = $("spec-preview");
const specJson = $("spec-json");
const memoryList = $("memory-list");

let engine = null;
let enginePref = null;
let loadedTier = null;
let currentTier = "mink-s";
let localMemories = [];

function showSpec(spec) {
  specJson.textContent = JSON.stringify(spec, null, 2);
  window.OniyaSpec?.render(spec, specPreview);
}

function appendUserMsg(text) {
  const art = document.createElement("article");
  art.className = "on-msg";
  art.dataset.role = "user";
  art.innerHTML = `<span class="on-msg-role">You</span><div class="on-msg-body"></div>`;
  art.querySelector(".on-msg-body").textContent = text;
  chatLog.appendChild(art);
  chatLog.scrollTop = chatLog.scrollHeight;
}

function renderMemories() {
  if (!localMemories.length) {
    memoryList.innerHTML = `<div class="on-empty on-text-xs">No taught facts yet.</div>`;
    return;
  }
  memoryList.innerHTML = "";
  localMemories.forEach((m) => {
    const row = document.createElement("div");
    row.className = "on-card on-p-2 on-stack on-gap-1";
    row.innerHTML = `<strong class="on-text-xs"></strong><span class="on-text-xs on-muted"></span>`;
    row.querySelector("strong").textContent = m.trigger;
    row.querySelector("span").textContent = m.fact;
    memoryList.appendChild(row);
  });
}

async function ensureEngine(forcePref) {
  const pref = forcePref || backendSelect.value || "gpu";
  if (engine && enginePref === pref) return engine;
  if (engine) {
    try { await engine.unload?.(); } catch {}
    loadedTier = null;
  }
  const sdk = await import("@nio-labs/web-sdk");
  const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);
  const wasmBase = isLocal
    ? "/wasm"
    : "https://cdn.jsdelivr.net/npm/@wllama/wllama@2.3.5/esm";
  const catalog = Array.isArray(sdk.DEFAULT_WEB_CATALOG)
    ? sdk.DEFAULT_WEB_CATALOG.map((entry) => ({
        ...entry,
        artifacts: (entry.artifacts || []).map((a) => ({
          ...a,
          url: isLocal ? `/local-models/${a.filename}` : a.url,
        })),
      }))
    : undefined;
  const webGpuRunner = sdk.NioWebGpuRunner ? new sdk.NioWebGpuRunner() : undefined;
  engine = new sdk.NioWebEngine({
    catalog,
    webGpuRunner,
    wasmOptions: {
      wllamaFactory: async (paths) => {
        const { Wllama } = await import("@wllama/wllama");
        return new Wllama({
          "single-thread/wllama.wasm":
            paths["single-thread/wllama.wasm"] ?? `${wasmBase}/single-thread/wllama.wasm`,
          "multi-thread/wllama.wasm":
            paths["multi-thread/wllama.wasm"] ?? `${wasmBase}/multi-thread/wllama.wasm`,
        });
      },
    },
  });
  enginePref = pref;
  await engine.init("nio-web-models", pref);
  const caps = await engine.capabilities();
  const usingGpu = pref !== "cpu" && caps?.webGpu && Boolean(webGpuRunner);
  const label = pref === "cpu"
    ? "WASM SIMD"
    : usingGpu
      ? "WebGPU"
      : `WASM (${caps?.webGpuReason || "no WebGPU"})`;
  backendBadge.textContent = `Backend: ${label}`;
  backendBadge.title = caps?.webGpuReason || "";
  const gpuBanner = $("gpu-banner");
  const gpuBannerText = $("gpu-banner-text");
  if (gpuBanner && gpuBannerText) {
    if (pref === "gpu" && !usingGpu) {
      const hint = caps?.webGpuReason === "no-adapter"
        ? "On Windows Chrome: enable <code>chrome://flags/#ignore-gpu-blocklist</code> and <code>chrome://flags/#enable-unsafe-webgpu</code>, then relaunch (or check <code>chrome://settings/system</code>)."
        : caps?.webGpuReason === "insecure-context"
          ? "Open this page on <code>http://localhost:5173</code>, <code>http://127.0.0.1:5173</code>, or HTTPS."
          : "Enable <code>chrome://flags/#enable-unsafe-webgpu</code> or update your browser.";
      gpuBannerText.innerHTML = `<strong>WebGPU unavailable (${caps?.webGpuReason || "unknown"}):</strong> falling back to CPU WASM SIMD (slower). ${hint}`;
      gpuBanner.hidden = false;
    } else {
      gpuBanner.hidden = true;
    }
  }
  if (pref === "gpu" && !usingGpu) {
    console.warn("[AgentStudio] WebGPU unavailable, falling back to wasm-simd:", caps?.webGpuReason);
  }
  return engine;
}

async function clearModelCache(tierId) {
  try {
    if (navigator.storage?.getDirectory) {
      const root = await navigator.storage.getDirectory();
      try {
        await root.removeEntry("nio-web-models", { recursive: true });
      } catch {
        // ignore if not present
      }
    }
    try {
      indexedDB.deleteDatabase("nio-web-models");
    } catch {}
    loadedTier = null;
    engine = null;
    window.Oniya?.toast(`Cleared cache for ${tierId}. Click Download Model to re-fetch.`, { variant: "success" });
    await checkTierStatus(tierId);
  } catch (err) {
    window.Oniya?.toast(`Could not clear cache: ${err.message || err}`, { variant: "danger" });
  }
}

async function checkTierStatus(tierId) {
  currentTier = tierId;
  pullBtn.hidden = true;
  resetModelBtn.hidden = true;
  try {
    modelStatus.textContent = "Checking...";
    const eng = await ensureEngine();
    const list = await eng.catalog();
    const entry = list.find((m) => m.id === tierId || m.tierId === tierId);
    if (entry?.installed) {
      modelStatus.textContent = `${tierId} installed`;
      modelStatus.dataset.variant = "success";
      pullBtn.hidden = true;
      resetModelBtn.hidden = false;
    } else {
      modelStatus.textContent = `${tierId} not downloaded`;
      modelStatus.dataset.variant = "danger";
      pullBtn.hidden = false;
    }
  } catch (err) {
    modelStatus.textContent = "SDK unavailable";
    modelStatus.dataset.variant = "danger";
    window.Oniya?.toast(`Could not init @nio-labs/web-sdk: ${err.message || err}`, { variant: "danger" });
  }
}

async function pullSelectedModel() {
  const tierId = modelSelect.value;
  if (tierId === "demo") return;
  try {
    pullBtn.disabled = true;
    pullBtn.textContent = "Starting...";
    dlBanner.hidden = false;
    dlBar.value = 0;
    dlPct.textContent = "0%";
    dlLabel.textContent = `Preparing ${tierId} download...`;

    const eng = await ensureEngine();
    await eng.pull(tierId, (p) => {
      const pct = p.totalBytes ? Math.round((p.downloadedBytes / p.totalBytes) * 100) : 0;
      dlBar.value = pct;
      dlPct.textContent = `${pct}%`;
      dlLabel.textContent = `Downloading ${p.artifactId || tierId}...`;
    });

    dlBanner.hidden = true;
    pullBtn.hidden = true;
    modelStatus.textContent = `${tierId} ready`;
    modelStatus.dataset.variant = "success";
    window.Oniya?.toast(`${tierId} downloaded!`, { variant: "success" });
  } catch (err) {
    console.error("[AgentStudio] pull failed:", err);
    dlLabel.textContent = `Download failed: ${err.message || err}`;
    modelStatus.textContent = "Download failed";
    modelStatus.dataset.variant = "danger";
    window.Oniya?.toast(`Download failed: ${err.message || err}`, { variant: "danger", ms: 6000 });
  } finally {
    pullBtn.disabled = false;
    pullBtn.textContent = "Download Model";
  }
}

async function runDemoStream(prompt) {
  const session = window.OniyaStream.createSession(chatLog, { role: "Demo Assistant" });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  session.handleEvent("thinking", { label: "Routing to Mink S (demo replay)" });
  await sleep(450);
  session.handleEvent("step", { id: "1", label: "Checked Oniya manifest", state: "done", meta: "52 core" });
  session.handleEvent("tool", { name: "oniya.validate_ui", status: "OK", output: { valid: true, issues: [] } });
  await sleep(300);

  if (/approval|deploy/i.test(prompt)) {
    session.handleEvent("approval", {
      id: "deploy-1",
      title: "Deploy Agent Studio to edge?",
      detail: "Publishes static bundle (~14 KB UI CSS/JS) with zero API keys.",
      approveLabel: "Approve Deploy",
    });
  } else {
    showSpec(DEMO_SPEC);
checkTierStatus(currentTier);
  }

  const reply = `Generated using Oniya Core v0.5.2 (preset: ${window.Oniya?.getPreset?.() || "nordic"})! Switch the model selector to Mink S or Mink 1.5B to run live local inference inside your browser via @nio-labs/web-sdk.`;
  for (const word of reply.split(" ")) {
    session.handleEvent("token", word + " ");
    chatLog.scrollTop = chatLog.scrollHeight;
    await sleep(35);
  }
  session.handleEvent("done", {});
}

const ONIYA_SPEC_SYSTEM_HINT =
  'Reply with ONE valid JSON object inside ```json``` (start with "{", double-quoted keys and strings, no YAML, no markdown bullets, no prose). Use ONLY the user request content. EVERY object (root and every child) MUST start with "type". Keep every title/label/value/text short (1-4 words). Root type is "card" with type, title, desc, and children array. Allowed child types: grid (type, cols, gap, children), row (type, gap, children), stat (type, label, value, variant), heading (type, text), text (type, text), alert (type, variant, text), banner (type, variant, text), diff (type, title, content), button (type, variant, text, toast).';

function normalizeSpec(node, parentType) {
  if (!node || typeof node !== "object") return node;
  if (!node.type && node.card && typeof node.card === "object") {
    node = { type: "card", ...node.card };
  }
  if (!node.type) {
    if (Array.isArray(node.children)) node.type = "card";
    else if (parentType === "grid" || node.value !== undefined) node.type = "stat";
    else if (node.title) node.type = "card";
    else if (node.text) node.type = "text";
  }
  if (Array.isArray(node.cols)) {
    if (node.cols.length > 0 && !Array.isArray(node.children)) {
      node.children = node.cols;
      node.cols = Math.min(node.children.length || 2, 3);
    } else {
      delete node.cols;
    }
  }
  if (Array.isArray(node.children) && node.type === "stat") {
    node.type = parentType ? "grid" : "card";
    if (node.type === "grid" && typeof node.cols !== "number") node.cols = Math.min(node.children.length || 2, 3);
  }
  if (!parentType && node.type === "card" && Array.isArray(node.children)) {
    if (node.successAlert && !node.children.some((c) => c?.type === "alert")) {
      node.children.push({
        type: "alert",
        variant: "success",
        text: typeof node.successAlert === "string" ? node.successAlert : "All systems operational.",
      });
    }
    if (node.primaryRefreshButton && !node.children.some((c) => c?.type === "button")) {
      node.children.push({
        type: "button",
        variant: "primary",
        text: typeof node.primaryRefreshButton === "string" ? node.primaryRefreshButton : "Refresh",
        toast: true,
      });
    }
  }
  if (node.type === "stat") {
    if (!node.label && node.title) node.label = node.title;
    if (node.value === undefined && node.content !== undefined) node.value = String(node.content);
    if (!node.label && node.value === undefined && node.text) node.type = "text";
    if (typeof node.badge !== "string") delete node.badge;
  }
  if (node.type === "primary" || node.type === "secondary" || node.type === "danger" || node.type === "ghost") {
    node.variant = node.variant || node.type;
    node.type = "button";
  }
  if ((node.type === "alert" || node.type === "banner") && !node.text) {
    const fallback = node.desc || node.message || node.title || node.content;
    if (fallback !== undefined) node.text = String(fallback);
  }
  if (node.type === "grid" && (typeof node.gap !== "number" || node.gap > 6)) {
    node.gap = 2;
  }
  if (Array.isArray(node.children)) {
    node.children = node.children.map((c) => normalizeSpec(c, node.type));
  }
  return node;
}

function closeTruncatedJson(str) {
  // Trim trailing incomplete token after the last complete value/brace
  let s = str.replace(/,\s*\{[^}]*$/, "").replace(/,\s*"[^"]*$/, "").replace(/,\s*$/, "");
  const stack = [];
  let inStr = false;
  let esc = false;
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (esc) { out += ch; esc = false; continue; }
    if (ch === "\\") { out += ch; esc = true; continue; }
    if (ch === '"') { out += ch; inStr = !inStr; continue; }
    if (inStr) { out += ch; continue; }
    if (ch === "{") { stack.push("}"); out += ch; }
    else if (ch === "[") { stack.push("]"); out += ch; }
    else if (ch === "}" || ch === "]") {
      if (stack.length && stack[stack.length - 1] !== ch) {
        // Close mismatched inner bracket (e.g. missing "]" before "}")
        while (stack.length && stack[stack.length - 1] !== ch) out += stack.pop();
      }
      if (stack.length) { stack.pop(); out += ch; }
    } else {
      out += ch;
    }
  }
  if (inStr) out += '"';
  return out + stack.reverse().join("");
}

function tryParseWithRepair(raw) {
  const cleaned = raw.trim().replace(/^```json\s*/i, "").replace(/`+\s*$/, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    // Repair common small-LLM mistakes: unquoted keys, missing commas, trailing commas, and truncated closing brackets
    const repaired = cleaned
      .replace(/([{,]\s*)([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g, '$1"$2":')
      .replace(/("(?:\\.|[^"\\])*"|\btrue\b|\bfalse\b|\bnull\b|\d+)\s+(?="[^"]*"\s*:)/g, "$1, ")
      .replace(/,\s*([}\]])/g, "$1");
    try {
      return JSON.parse(repaired);
    } catch {
      return JSON.parse(closeTruncatedJson(repaired));
    }
  }
}

function tryExtractSpec(text) {
  const m =
    text.match(/```json\s*([\s\S]*?)`{2,3}/i) ||
    text.match(/```json\s*([\s\S]*)$/i) ||
    text.match(/(\{[\s\S]*)/);
  if (!m) return null;
  try {
    const parsed = tryParseWithRepair(m[1]);
    if (!parsed || typeof parsed !== "object") return null;
    const normalized = normalizeSpec(parsed);
    return normalized.type ? normalized : null;
  } catch (err) {
    console.warn("[AgentStudio] Could not parse OniyaSpec JSON:", err, m[1]);
    return null;
  }
}

async function runMinkStream(prompt) {
  // Render thinking indicator immediately after receiving the prompt
  const session = window.OniyaStream.createSession(chatLog, { role: currentTier });
  session.handleEvent("thinking", {
    label: loadedTier !== currentTier
      ? `Loading ${currentTier} & thinking`
      : `Running ${currentTier} locally`,
  });
  chatLog.scrollTop = chatLog.scrollHeight;
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

  const eng = await ensureEngine();
  const selectedAdapter = LORA_ADAPTERS.find(
    (a) => a.id === loraSelect?.value && (!a.tiers || a.tiers.includes(currentTier))
  );
  const loadKey = `${currentTier}:${selectedAdapter ? selectedAdapter.id : "base"}`;
  if (loadedTier !== loadKey) {
    modelStatus.textContent = `Loading ${currentTier}${selectedAdapter ? ` + ${selectedAdapter.label}` : ""}...`;
    let loraArg;
    if (selectedAdapter && eng.storage) {
      try {
        if (!(await eng.storage.has(selectedAdapter.storageKey))) {
          const url = `${import.meta.env.BASE_URL}lora/${selectedAdapter.file}?v=${selectedAdapter.version || "1"}`;
          const resp = await fetch(url);
          if (resp.ok) {
            let bytes = new Uint8Array(await resp.arrayBuffer());
            // Vite/CDNs may send Content-Encoding: gzip for .tar.gz, so fetch() can return raw .tar.
            // Re-wrap as gzip so @nio-labs/web-sdk's parseAnyLora() always detects the archive cleanly.
            if (bytes.byteLength >= 2 && !(bytes[0] === 0x1f && bytes[1] === 0x8b) && typeof CompressionStream === "function") {
              const cs = new CompressionStream("gzip");
              const writer = cs.writable.getWriter();
              writer.write(bytes);
              writer.close();
              bytes = new Uint8Array(await new Response(cs.readable).arrayBuffer());
            }
            await eng.storage.put(selectedAdapter.storageKey, bytes);
          }
        }
        if (await eng.storage.has(selectedAdapter.storageKey)) loraArg = selectedAdapter.storageKey;
      } catch (err) {
        console.warn(`[AgentStudio] Could not load LoRA '${selectedAdapter.id}':`, err);
      }
    }
    const loaded = await eng.load(currentTier, loraArg);
    loadedTier = loadKey;
    const activeBackend = loaded?.backend || "unknown";
    const caps = await eng.capabilities();
    const threads = loaded?.threads ? `${loaded.threads}t` : (caps?.crossOriginIsolated && caps?.sharedArrayBuffer ? "multi-thread" : "1t");
    const extra = activeBackend === "wasm-simd"
      ? `${threads} · ${caps?.webGpuReason || "cpu"}`
      : "GPU";
    const loraTag = loaded?.lora || loaded?.loraName ? ` + ${selectedAdapter?.label || "LoRA"}` : "";
    if (loraArg && !loraTag && loaded?.loraFallbackReason) {
      console.warn("[AgentStudio] LoRA fallback:", loaded.loraFallbackReason);
    }
    modelStatus.textContent = `${currentTier} loaded${loraTag}`;
    modelStatus.dataset.variant = "success";
    backendBadge.textContent = `Backend: ${activeBackend} (${extra})`;
    session.handleEvent("thinking", { label: `Running ${currentTier}${loraTag} locally` });
  }
  const t0 = performance.now();
  let ttftMs = null;
  const isSpecPrompt = /ui|card|spec|dashboard|page|button|form|status/i.test(prompt);
  const fullPrompt = isSpecPrompt
    ? `${ONIYA_SPEC_SYSTEM_HINT}\n\nRequest: ${prompt}`
    : prompt;
  let fullText = "";
  const summary = await eng.generateStream(
    fullPrompt,
    { maxTokens: 512, temperature: isSpecPrompt ? 0.1 : 0.2 },
    (tok) => {
    if (ttftMs === null) ttftMs = Math.round(performance.now() - t0);
    fullText += tok;
    session.handleEvent("token", tok);
    chatLog.scrollTop = chatLog.scrollHeight;
  });
  const baseBadge = backendBadge.textContent.split(" · ")[0];
  const parts = [baseBadge];
  if (ttftMs !== null) parts.push(`TTFT ${(ttftMs / 1000).toFixed(1)}s`);
  if (summary?.tokensPerSec) parts.push(`${summary.tokensPerSec.toFixed(1)} tok/s`);
  backendBadge.textContent = parts.join(" · ");
  session.handleEvent("done", {});
  if (/^([!?.])\1{10,}/.test(fullText.trim()) || /(.)\1{24,}/.test(fullText)) {
    window.Oniya?.toast(`${currentTier} hit a repeated-token glitch on WebGPU — try switching Backend to WASM SIMD.`, { variant: "danger", ms: 6000 });
    return;
  }
  const parsed = tryExtractSpec(fullText);
  if (parsed && (parsed.title || parsed.desc || parsed.text || (Array.isArray(parsed.children) && parsed.children.length > 0))) {
    showSpec(parsed);
    window.Oniya?.toast("Live Spec Preview updated from Mink!", { variant: "success" });
  } else if (parsed) {
    const hint = currentTier === "mink-1.5b"
      ? "try re-sending or simplifying the prompt."
      : "try Mink 1.5B for better JSON accuracy.";
    window.Oniya?.toast(`Model returned an incomplete spec — ${hint}`, { variant: "danger", ms: 5000 });
  }
}

async function handlePrompt(prompt) {
  const text = prompt.trim();
  if (!text) return;
  appendUserMsg(text);
  $("send-btn").disabled = true;
  try {
    await runMinkStream(text);
  } catch (err) {
    const msg = String(err.message || err);
    if (/non-empty Blob or File/i.test(msg)) {
      resetModelBtn.hidden = false;
      pullBtn.hidden = false;
      modelStatus.textContent = "Empty cached file";
      modelStatus.dataset.variant = "danger";
      window.Oniya?.toast("Cached model file is 0 bytes (interrupted download). Click 'Clear Cache' then 'Download Model'.", { variant: "danger", ms: 7000 });
    } else {
      window.Oniya?.toast(msg, { variant: "danger" });
    }
  } finally {
    $("send-btn").disabled = false;
  }
}

// Wire UI events
syncLoraOptions(modelSelect.value);
modelSelect.addEventListener("change", () => {
  syncLoraOptions(modelSelect.value);
  checkTierStatus(modelSelect.value);
});
loraSelect?.addEventListener("change", () => {
  loadedTier = null;
  const sel = LORA_ADAPTERS.find((a) => a.id === loraSelect.value);
  if (modelStatus.textContent.includes("loaded")) {
    modelStatus.textContent = `${modelSelect.value} (${sel ? `${sel.label} pending` : "base pending"})`;
  }
});
backendSelect.addEventListener("change", async () => {
  const pref = backendSelect.value;
  window.Oniya?.toast(`Switching backend to ${pref === "gpu" ? "WebGPU" : "WASM SIMD"}...`);
  await ensureEngine(pref);
  await checkTierStatus(modelSelect.value);
});
pullBtn.addEventListener("click", pullSelectedModel);
resetModelBtn.addEventListener("click", () => clearModelCache(modelSelect.value));
presetSelect.addEventListener("change", () => {
  const val = presetSelect.value;
  if (window.Oniya?.setPreset) {
    window.Oniya.setPreset(val);
  } else {
    if (!val || val === "default") {
      document.documentElement.removeAttribute("data-on-preset");
    } else {
      document.documentElement.setAttribute("data-on-preset", val);
    }
  }
  try {
    localStorage.setItem("on-preset", val);
  } catch {}
});
$("clear-btn").addEventListener("click", () => { chatLog.innerHTML = ""; });
$("copy-spec-btn").addEventListener("click", () => {
  navigator.clipboard?.writeText(specJson.textContent);
  window.Oniya?.toast("Copied JSON spec", { variant: "success" });
});
$("prompt-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const val = $("prompt-input").value;
  $("prompt-input").value = "";
  handlePrompt(val);
});
document.querySelectorAll("[data-prompt]").forEach((chip) => {
  chip.addEventListener("click", () => handlePrompt(chip.dataset.prompt));
});
$("teach-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const trigger = $("teach-key").value.trim();
  const fact = $("teach-val").value.trim();
  if (!trigger || !fact) return;
  localMemories.push({ trigger, fact });
  renderMemories();
  if (engine) {
    try { await engine.teach(trigger, fact); } catch {}
  }
  e.target.reset();
  window.Oniya?.toast(`Remembered: ${trigger}`, { variant: "success" });
});

document.addEventListener("oniya:approve", (e) => window.Oniya?.toast(`Approved: ${e.detail?.title || "action"}`, { variant: "success" }));
document.addEventListener("oniya:reject", () => window.Oniya?.toast("Rejected", { variant: "danger" }));

// Sync saved preset & render initial spec
try {
  const saved = localStorage.getItem("on-preset");
  if (saved) presetSelect.value = saved;
} catch {}
showSpec(DEMO_SPEC);
checkTierStatus(currentTier);
