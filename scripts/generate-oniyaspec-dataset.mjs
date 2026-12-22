import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, "../data");
const OUT_FILE = path.join(OUT_DIR, "oniyaspec-lora.jsonl");

const ENGINE_SYSTEM_PROMPT =
  "You are Nio Mink (vMicroLM-Growth), created by Nio Labs. Be natural, concise, and accurate.";

const SYSTEM_PROMPT =
  'Reply with ONE valid JSON object inside ```json``` (start with "{", double-quoted keys and strings, no YAML, no markdown bullets, no prose). Use ONLY the user request content. EVERY object (root and every child) MUST start with "type". Keep every title/label/value/text short (1-4 words). Root type is "card" with type, title, desc, and children array. Allowed child types: grid (type, cols, gap, children), row (type, gap, children), stat (type, label, value, variant), heading (type, text), text (type, text), alert (type, variant, text), banner (type, variant, text), diff (type, title, content), button (type, variant, text, toast).';

// Deterministic pseudo-random helper so regeneration is reproducible
let seed = 42;
function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 0xffffffff;
}
function pick(arr) {
  return arr[Math.floor(rand() * arr.length)];
}

const DOMAINS = [
  { name: "SaaS Status", desc: "Live service health", metrics: [["Uptime", "99.9%", "success"], ["Latency", "18ms", "accent"], ["Errors", "0.01%", "success"], ["RPS", "1.4k", "accent"]] },
  { name: "Edge Cluster", desc: "Local node telemetry", metrics: [["Active RAM", "624 MB", "success"], ["UI CSS", "9.9 KB", "accent"], ["Nodes", "4 online", "success"], ["Load", "0.42", "accent"]] },
  { name: "API Gateway", desc: "Endpoint traffic metrics", metrics: [["Requests", "48k/m", "accent"], ["P95", "42ms", "success"], ["5xx Rate", "0.2%", "warning"], ["Cache Hit", "94%", "success"]] },
  { name: "CI Pipeline", desc: "Build and test summary", metrics: [["Tests", "142 pass", "success"], ["Duration", "38s", "accent"], ["Coverage", "91%", "success"], ["Warnings", "2", "warning"]] },
  { name: "Billing Usage", desc: "Current cycle usage", metrics: [["Spend", "$128", "accent"], ["Seats", "12 / 20", "success"], ["Storage", "84 GB", "warning"], ["Invoices", "0 due", "success"]] },
  { name: "Database Health", desc: "Primary replica status", metrics: [["Connections", "64", "accent"], ["Rep Lag", "4ms", "success"], ["Disk Used", "71%", "warning"], ["IOPS", "3.2k", "accent"]] },
  { name: "Mobile Release", desc: "App store build health", metrics: [["Crash Free", "99.8%", "success"], ["Bundle", "14 MB", "accent"], ["Installs", "8.4k", "success"], ["ANR Rate", "0.1%", "success"]] },
  { name: "AI Inference", desc: "Local WebGPU metrics", metrics: [["TTFT", "0.4s", "success"], ["Speed", "38 tok/s", "accent"], ["VRAM", "1.2 GB", "accent"], ["Queue", "0", "success"]] },
];

const PRICING_TIERS = [
  { tier: "Starter", seats: "3 seats", storage: "20 GB", price: "$9/mo", cta: "Start Free" },
  { tier: "Pro", seats: "10 seats", storage: "250 GB", price: "$29/mo", cta: "Start Trial" },
  { tier: "Team", seats: "25 seats", storage: "1 TB", price: "$79/mo", cta: "Upgrade Team" },
  { tier: "Scale", seats: "100 seats", storage: "5 TB", price: "$199/mo", cta: "Contact Sales" },
  { tier: "Enterprise", seats: "Unlimited", storage: "Custom", price: "Custom", cta: "Book Demo" },
  { tier: "Hobby", seats: "1 seat", storage: "5 GB", price: "$0/mo", cta: "Get Started" },
];

const APPROVAL_TASKS = [
  { title: "Shell Command", desc: "Review command before run", banner: "Executes on production host", cmd: "rm -rf /tmp/stale-cache", ok: "Approve", no: "Reject" },
  { title: "Deploy Release", desc: "Promote v0.5.2 to main", banner: "Affects live traffic", cmd: "deploy --env prod --tag v0.5.2", ok: "Deploy", no: "Cancel" },
  { title: "DB Migration", desc: "Apply schema index update", banner: "Locks users table briefly", cmd: "migrate up 20261222_idx", ok: "Run Migration", no: "Abort" },
  { title: "Secret Rotation", desc: "Rotate API signing key", banner: "Old keys expire in 1h", cmd: "keys rotate --scope api", ok: "Rotate", no: "Skip" },
  { title: "Firewall Rule", desc: "Open port 443 ingress", banner: "Public endpoint exposure", cmd: "fw allow tcp/443 0.0.0.0/0", ok: "Allow", no: "Deny" },
  { title: "PR Merge", desc: "Merge fix into main", banner: "2 checks pending", cmd: "git merge --squash feat/ui", ok: "Merge", no: "Hold" },
];

const DIFF_FIXES = [
  { title: "Fix Button Class", content: "- class=\"on-gap-3\"\n+ class=\"on-gap-4\"", banner: "0 issues remaining", ok: "Re-run", no: "Close" },
  { title: "Fix Alert Key", content: "- \"desc\": \"Ready\"\n+ \"text\": \"Ready\"", banner: "Schema check passed", ok: "Validate", no: "Dismiss" },
  { title: "Fix Route Anchor", content: "- href=\"/docs\"\n+ href=\"#/docs\"", banner: "All links valid", ok: "Test", no: "Done" },
  { title: "Fix Theme Preset", content: "- preset = \"nordic\"\n+ preset = savedPreset", banner: "Persistence verified", ok: "Save", no: "Cancel" },
  { title: "Fix F16 Decode", content: "- unpack2x16float(h).x\n+ softwareF16ToF32(h)", banner: "Precision checks pass", ok: "Rebuild", no: "Close" },
  { title: "Fix Barrier Race", content: "- let m = buf[0];\n+ let m = buf[0];\n+ workgroupBarrier();", banner: "Zero race warnings", ok: "Verify", no: "Close" },
];

const ALERTS = [
  ["success", "All checks passed."],
  ["success", "Deployment completed cleanly."],
  ["success", "Cache synced locally."],
  ["info", "New version available."],
  ["info", "Running in offline mode."],
  ["warning", "Disk usage above 80%."],
  ["warning", "Rate limit approaching."],
  ["danger", "Two tests failed."],
  ["danger", "Connection lost. Retry."],
];

const HEADINGS = [
  "Overview", "Summary", "Metrics", "System Status", "Action Required",
  "Plan Details", "Validation Report", "Recent Activity", "Quick Actions",
];

const BUTTON_PAIRS = [
  ["Save", "primary", "Cancel", "ghost"],
  ["Approve", "primary", "Reject", "danger"],
  ["Confirm", "primary", "Back", "secondary"],
  ["Retry", "primary", "Dismiss", "ghost"],
  ["Publish", "primary", "Discard", "danger"],
  ["Apply", "primary", "Reset", "secondary"],
];

const examples = [];
function add(prompt, spec) {
  examples.push({
    messages: [
      { role: "system", content: ENGINE_SYSTEM_PROMPT },
      { role: "user", content: `${SYSTEM_PROMPT}\n\nRequest: ${prompt}` },
      { role: "assistant", content: "```json\n" + JSON.stringify(spec) + "\n```" },
    ],
  });
}

// 1. Status cards with 2-col grid + alert + button (48 examples)
for (let i = 0; i < 48; i++) {
  const d = DOMAINS[i % DOMAINS.length];
  const m1 = d.metrics[i % d.metrics.length];
  const m2 = d.metrics[(i + 1) % d.metrics.length];
  const [alertVar, alertText] = ALERTS[i % ALERTS.length];
  const cta = pick(["Refresh", "Sync", "Inspect", "Ping Node", "Reload"]);
  const ctaVar = pick(["primary", "secondary"]);
  const phr = [
    `Build a ${d.name} card with a 2-column grid of 2 stat metrics (${m1[0]} ${m1[1]} ${m1[2]}, ${m2[0]} ${m2[1]} ${m2[2]}), a ${alertVar} alert, and a ${ctaVar} ${cta} button`,
    `Create a ${d.name} dashboard card showing ${m1[0]} (${m1[1]}) and ${m2[0]} (${m2[1]}) in 2 columns, plus a ${alertVar} alert and ${cta} button`,
    `Design a compact ${d.name} status card: 2 stats (${m1[0]} ${m1[1]}, ${m2[0]} ${m2[1]}), ${alertVar} alert, and ${ctaVar} ${cta} button`,
  ][i % 3];
  add(phr, {
    type: "card",
    title: d.name,
    desc: d.desc,
    children: [
      {
        type: "grid",
        cols: 2,
        gap: 4,
        children: [
          { type: "stat", label: m1[0], value: m1[1], variant: m1[2] },
          { type: "stat", label: m2[0], value: m2[1], variant: m2[2] },
        ],
      },
      { type: "alert", variant: alertVar, text: alertText },
      { type: "button", variant: ctaVar, text: cta, toast: true },
    ],
  });
}

// 2. Pricing cards with heading + 3-col stat grid + primary CTA (36 examples)
for (let i = 0; i < 36; i++) {
  const p = PRICING_TIERS[i % PRICING_TIERS.length];
  const gap = pick([2, 4]);
  const desc = pick([`${p.tier} plan features`, `Monthly ${p.tier} pricing`, `Flexible ${p.tier} tier`]);
  const phr = [
    `Build a compact ${p.tier} pricing card with a heading, a 3-column grid of 3 stat metrics (Seats ${p.seats}, Storage ${p.storage}, Price ${p.price}), and a full primary ${p.cta} button`,
    `Create a ${p.tier} plan card with heading, Seats ${p.seats}, Storage ${p.storage}, Price ${p.price} in a 3-column grid, and a primary ${p.cta} button`,
    `Make a pricing card for ${p.tier} tier (${p.seats}, ${p.storage}, ${p.price}) with a ${p.cta} button`,
  ][i % 3];
  add(phr, {
    type: "card",
    title: `${p.tier} Plan`,
    desc,
    children: [
      { type: "heading", text: `${p.tier} Tier` },
      {
        type: "grid",
        cols: 3,
        gap,
        children: [
          { type: "stat", label: "Seats", value: p.seats, variant: "accent" },
          { type: "stat", label: "Storage", value: p.storage, variant: "accent" },
          { type: "stat", label: "Price", value: p.price, variant: "success" },
        ],
      },
      { type: "button", variant: "primary", text: p.cta, toast: true },
    ],
  });
}

// 3. Approval flow cards with banner + text + row of 2 buttons (42 examples)
for (let i = 0; i < 42; i++) {
  const a = APPROVAL_TASKS[i % APPROVAL_TASKS.length];
  const bVar = pick(["warning", "danger"]);
  const phr = [
    `Build an MCP tool approval card for ${a.title} with a ${bVar} banner and a row containing two buttons: ${a.ok} (primary) and ${a.no} (danger)`,
    `Create an approval card describing "${a.cmd}", with a ${bVar} banner and ${a.ok} / ${a.no} buttons in a row`,
    `Make a confirmation card for ${a.title}: ${bVar} banner, command text, and a row with ${a.ok} (primary) and ${a.no} (danger)`,
  ][i % 3];
  add(phr, {
    type: "card",
    title: a.title,
    desc: a.desc,
    children: [
      { type: "banner", variant: bVar, text: a.banner },
      { type: "text", text: a.cmd },
      {
        type: "row",
        gap: 2,
        children: [
          { type: "button", variant: "primary", text: a.ok, toast: true },
          { type: "button", variant: "danger", text: a.no, toast: true },
        ],
      },
    ],
  });
}

// 4. Validator / Diff report cards with banner + diff + row of 2 buttons (42 examples)
for (let i = 0; i < 42; i++) {
  const d = DIFF_FIXES[i % DIFF_FIXES.length];
  const bVar = pick(["success", "info"]);
  const phr = [
    `Build an MCP validator report card with a ${bVar} banner (${d.banner}), a diff block showing ${d.title}, and a row with ${d.ok} (primary) and ${d.no} (ghost) buttons`,
    `Create a code review diff card titled ${d.title} with a ${bVar} banner and ${d.ok} / ${d.no} actions`,
    `Show a validator report for ${d.title} using a ${bVar} banner, diff block, and two buttons`,
  ][i % 3];
  add(phr, {
    type: "card",
    title: "Validator Report",
    desc: d.title,
    children: [
      { type: "banner", variant: bVar, text: d.banner },
      { type: "diff", title: d.title, content: d.content },
      {
        type: "row",
        gap: 2,
        children: [
          { type: "button", variant: "primary", text: d.ok, toast: true },
          { type: "button", variant: "ghost", text: d.no, toast: false },
        ],
      },
    ],
  });
}

// 5. 4-stat KPI grids (36 examples)
for (let i = 0; i < 36; i++) {
  const d = DOMAINS[i % DOMAINS.length];
  const h = HEADINGS[i % HEADINGS.length];
  add(`Build a ${d.name} KPI overview card with a 2-column grid of 4 stat metrics`, {
    type: "card",
    title: d.name,
    desc: d.desc,
    children: [
      { type: "heading", text: h },
      {
        type: "grid",
        cols: 2,
        gap: 4,
        children: d.metrics.map(([label, value, variant]) => ({
          type: "stat",
          label,
          value,
          variant,
        })),
      },
    ],
  });
}

// 6. Simple alert / banner + action cards (36 examples)
for (let i = 0; i < 36; i++) {
  const [v, t] = ALERTS[i % ALERTS.length];
  const [b1, v1, b2, v2] = BUTTON_PAIRS[i % BUTTON_PAIRS.length];
  const heading = HEADINGS[i % HEADINGS.length];
  const isBanner = i % 2 === 0;
  add(
    `Build a notification card titled "${heading}" with a ${v} ${isBanner ? "banner" : "alert"} saying "${t}" and a row with ${b1} (${v1}) and ${b2} (${v2}) buttons`,
    {
      type: "card",
      title: heading,
      desc: "Status notification",
      children: [
        { type: isBanner ? "banner" : "alert", variant: v, text: t },
        {
          type: "row",
          gap: 2,
          children: [
            { type: "button", variant: v1, text: b1, toast: true },
            { type: "button", variant: v2, text: b2, toast: false },
          ],
        },
      ],
    }
  );
}

// Validate every single example's JSON strictly
const VALID_TYPES = new Set(["card", "grid", "row", "stat", "heading", "text", "alert", "banner", "diff", "button"]);
function validateNode(node) {
  if (!node || typeof node !== "object") throw new Error("Invalid node");
  const keys = Object.keys(node);
  if (keys[0] !== "type") throw new Error(`First key must be 'type', got '${keys[0]}'`);
  if (!VALID_TYPES.has(node.type)) throw new Error(`Unknown type '${node.type}'`);
  if (Array.isArray(node.children)) node.children.forEach(validateNode);
}
for (const ex of examples) {
  const raw = ex.messages[2].content.replace(/^```json\n/, "").replace(/\n```$/, "");
  validateNode(JSON.parse(raw));
}

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(OUT_FILE, examples.map((e) => JSON.stringify(e)).join("\n") + "\n", "utf8");
console.log(`Generated & validated ${examples.length} examples -> ${OUT_FILE}`);
