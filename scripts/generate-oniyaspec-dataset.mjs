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

let seed = 1337;
function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 0xffffffff;
}
function pick(arr) {
  return arr[Math.floor(rand() * arr.length)];
}
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const VERBS = ["Build", "Create", "Design", "Make", "Generate", "Show", "Give me"];

const DOMAINS = [
  { name: "SaaS Status", desc: "Live service health", metrics: [["Uptime", "99.9%", "success"], ["Latency", "18ms", "accent"], ["Errors", "0.01%", "success"], ["RPS", "1.4k", "accent"]] },
  { name: "Edge Cluster", desc: "Local node telemetry", metrics: [["Active RAM", "624 MB", "success"], ["UI CSS", "9.9 KB", "accent"], ["Nodes", "4 online", "success"], ["Load", "0.42", "accent"]] },
  { name: "API Gateway", desc: "Endpoint traffic metrics", metrics: [["Requests", "48k/m", "accent"], ["P95", "42ms", "success"], ["5xx Rate", "0.2%", "warning"], ["Cache Hit", "94%", "success"]] },
  { name: "CI Pipeline", desc: "Build and test summary", metrics: [["Tests", "142 pass", "success"], ["Duration", "38s", "accent"], ["Coverage", "91%", "success"], ["Warnings", "2", "warning"]] },
  { name: "Billing Usage", desc: "Current cycle usage", metrics: [["Spend", "$128", "accent"], ["Seats", "12 / 20", "success"], ["Storage", "84 GB", "warning"], ["Invoices", "0 due", "success"]] },
  { name: "Database Health", desc: "Primary replica status", metrics: [["Connections", "64", "accent"], ["Rep Lag", "4ms", "success"], ["Disk Used", "71%", "warning"], ["IOPS", "3.2k", "accent"]] },
  { name: "Mobile Release", desc: "App store build health", metrics: [["Crash Free", "99.8%", "success"], ["Bundle", "14 MB", "accent"], ["Installs", "8.4k", "success"], ["ANR Rate", "0.1%", "success"]] },
  { name: "AI Inference", desc: "Local WebGPU metrics", metrics: [["TTFT", "0.4s", "success"], ["Speed", "38 tok/s", "accent"], ["VRAM", "1.2 GB", "accent"], ["Queue", "0", "success"]] },
  { name: "E-Commerce", desc: "Daily store snapshot", metrics: [["Orders", "312", "accent"], ["Revenue", "$14.2k", "success"], ["Refunds", "1.1%", "warning"], ["Conv Rate", "3.8%", "success"]] },
  { name: "CDN Edge", desc: "Global cache metrics", metrics: [["Hit Ratio", "96%", "success"], ["Bandwidth", "4.2 TB", "accent"], ["Regions", "24 active", "success"], ["Errors", "0.02%", "success"]] },
  { name: "Auth Service", desc: "Identity token health", metrics: [["Logins", "9.1k", "accent"], ["Success", "99.4%", "success"], ["MFA Rate", "82%", "accent"], ["Blocked", "14", "warning"]] },
  { name: "Queue Worker", desc: "Background job monitor", metrics: [["Pending", "18", "accent"], ["Processed", "52k", "success"], ["Failed", "3", "danger"], ["Workers", "8 busy", "success"]] },
];

const PRICING_TIERS = [
  { tier: "Starter", seats: "3", storage: "20 GB", price: "$9/mo", cta: "Start Free" },
  { tier: "Basic", seats: "5", storage: "50 GB", price: "$15/mo", cta: "Choose Basic" },
  { tier: "Pro", seats: "10", storage: "250 GB", price: "$29/mo", cta: "Start Trial" },
  { tier: "Growth", seats: "15", storage: "500 GB", price: "$49/mo", cta: "Upgrade Now" },
  { tier: "Team", seats: "25", storage: "1 TB", price: "$79/mo", cta: "Upgrade Team" },
  { tier: "Business", seats: "50", storage: "2 TB", price: "$129/mo", cta: "Start Business" },
  { tier: "Scale", seats: "100", storage: "5 TB", price: "$199/mo", cta: "Contact Sales" },
  { tier: "Enterprise", seats: "Unlimited", storage: "Custom", price: "Custom", cta: "Book Demo" },
  { tier: "Hobby", seats: "1", storage: "5 GB", price: "$0/mo", cta: "Get Started" },
];

const APPROVAL_TASKS = [
  { title: "Shell Command", desc: "Review command before run", banner: "Executes on production host", cmd: "rm -rf /tmp/stale-cache", ok: "Approve", no: "Reject" },
  { title: "Deploy Release", desc: "Promote release to main", banner: "Affects live traffic", cmd: "deploy --env prod", ok: "Deploy", no: "Cancel" },
  { title: "DB Migration", desc: "Apply schema index update", banner: "Locks users table briefly", cmd: "migrate up idx_users", ok: "Run Migration", no: "Abort" },
  { title: "Secret Rotation", desc: "Rotate API signing key", banner: "Old keys expire in 1h", cmd: "keys rotate --scope api", ok: "Rotate", no: "Skip" },
  { title: "Firewall Rule", desc: "Open port 443 ingress", banner: "Public endpoint exposure", cmd: "fw allow tcp/443", ok: "Allow", no: "Deny" },
  { title: "PR Merge", desc: "Merge fix into main", banner: "Checks pending review", cmd: "git merge --squash feat", ok: "Merge", no: "Hold" },
  { title: "Delete Bucket", desc: "Remove unused storage bucket", banner: "Action cannot be undone", cmd: "s3 rb old-assets", ok: "Delete", no: "Keep" },
  { title: "Restart Cluster", desc: "Rolling restart all nodes", banner: "Brief latency spike", cmd: "kubectl rollout restart", ok: "Restart", no: "Cancel" },
];

const DIFF_FIXES = [
  { title: "Fix Gap Class", content: "- class=\"on-gap-3\"\n+ class=\"on-gap-4\"", banner: "0 issues", ok: "Re-run", no: "Close" },
  { title: "Fix Alert Key", content: "- \"desc\": \"Ready\"\n+ \"text\": \"Ready\"", banner: "0 issues", ok: "Validate", no: "Dismiss" },
  { title: "Fix Route Hash", content: "- href=\"/docs\"\n+ href=\"#/docs\"", banner: "All checks passed", ok: "Test", no: "Done" },
  { title: "Fix Preset Save", content: "- preset = \"nordic\"\n+ preset = saved", banner: "0 issues found", ok: "Save", no: "Cancel" },
  { title: "Fix F16 Decode", content: "- unpack2x16float(h).x\n+ decodeF16(h)", banner: "Precision verified", ok: "Rebuild", no: "Close" },
  { title: "Fix Barrier Race", content: "- let m = buf[0];\n+ let m = buf[0];\n+ workgroupBarrier();", banner: "Zero race issues", ok: "Verify", no: "Close" },
  { title: "Fix CORS Header", content: "- origin: \"*\"\n+ origin: appUrl", banner: "1 fix applied", ok: "Re-run", no: "Close" },
  { title: "Fix Null Check", content: "- return x.name\n+ return x?.name", banner: "0 issues", ok: "Re-run", no: "Close" },
];

const ALERTS = [
  ["success", "All checks passed."],
  ["success", "Deployment completed."],
  ["success", "Cache synced locally."],
  ["info", "New version available."],
  ["info", "Running offline mode."],
  ["warning", "Disk usage above 80%."],
  ["warning", "Rate limit approaching."],
  ["danger", "Two tests failed."],
  ["danger", "Connection lost."],
];

const HEADINGS = [
  "Overview", "Summary", "Metrics", "System Status", "Action Required",
  "Plan Details", "Validation Report", "Recent Activity", "Quick Actions",
  "Configuration", "Health Check", "Security Review",
];

const BUTTON_PAIRS = [
  ["Save", "primary", "Cancel", "ghost"],
  ["Approve", "primary", "Reject", "danger"],
  ["Confirm", "primary", "Back", "secondary"],
  ["Retry", "primary", "Dismiss", "ghost"],
  ["Publish", "primary", "Discard", "danger"],
  ["Re-run", "primary", "Close", "ghost"],
  ["Apply", "primary", "Reset", "secondary"],
];

const METRIC_LABELS = [
  ["Users", "1.2k", "accent"],
  ["Revenue", "$8.4k", "success"],
  ["Growth", "+18%", "success"],
  ["Bounce", "24%", "warning"],
  ["CPU", "37%", "accent"],
  ["Memory", "1.8 GB", "accent"],
  ["Disk", "62%", "warning"],
  ["Errors", "0", "success"],
  ["Seats", "10", "accent"],
  ["Storage", "250 GB", "accent"],
  ["Price", "$29/mo", "success"],
  ["Quota", "80%", "warning"],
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

// 1. Status cards with 2-col grid + alert + button (both WITH and WITHOUT explicit values) (108)
for (let i = 0; i < 108; i++) {
  const d = DOMAINS[i % DOMAINS.length];
  const m1 = d.metrics[i % d.metrics.length];
  const m2 = d.metrics[(i + 1) % d.metrics.length];
  const [alertVar, alertText] = ALERTS[i % ALERTS.length];
  const cta = pick(["Refresh", "Sync", "Inspect", "Ping Node", "Reload"]);
  const ctaVar = pick(["primary", "secondary"]);
  const verb = pick(VERBS);
  const phr = [
    `${verb} a ${d.name} card with a 2-column grid of 2 stat metrics (${m1[0]} ${m1[1]} ${m1[2]}, ${m2[0]} ${m2[1]} ${m2[2]}), a ${alertVar} alert, and a ${ctaVar} ${cta} button`,
    `${verb} a ${d.name} status card with 2 stats (${m1[0]}, ${m2[0]}), a ${alertVar} alert, and a ${cta} button`,
    `${verb} a compact ${d.name} dashboard card showing ${m1[0]} and ${m2[0]}`,
    `${d.name} card with ${m1[0]} (${m1[1]}), ${m2[0]} (${m2[1]}), ${alertVar} alert, ${cta} button`,
  ][i % 4];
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

// 2. Pricing cards (HALF with NO values given in prompt, HALF with values) (108)
for (let i = 0; i < 108; i++) {
  const p = PRICING_TIERS[i % PRICING_TIERS.length];
  const gap = pick([2, 4]);
  const verb = pick(VERBS);
  const desc = pick([`${p.tier} plan features`, `Monthly ${p.tier} pricing`, `Flexible ${p.tier} tier`]);
  const phr = [
    `${verb} a compact ${p.tier} pricing card with a heading, a 3-column grid of 3 stat metrics (Seats, Storage, Price), and a full primary ${p.cta} button`,
    `${verb} a ${p.tier} pricing card with Seats, Storage, and Price in 3 columns plus a ${p.cta} button`,
    `${verb} a ${p.tier} plan card with heading, a 3-column grid (${p.seats} seats, ${p.storage}, ${p.price}), and a primary ${p.cta} button`,
    `${p.tier} pricing card: heading, 3 stats (Seats, Storage, Price), ${p.cta} button`,
  ][i % 4];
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

// 3. Approval flow cards (with and without explicit command text) (96)
for (let i = 0; i < 96; i++) {
  const a = APPROVAL_TASKS[i % APPROVAL_TASKS.length];
  const bVar = pick(["warning", "danger"]);
  const verb = pick(VERBS);
  const phr = [
    `${verb} an MCP tool approval card describing a ${a.title.toLowerCase()}, with a ${bVar} banner and a row containing two buttons: ${a.ok} (primary) and ${a.no} (danger)`,
    `${verb} an approval card for ${a.title} with a ${bVar} banner and ${a.ok}/${a.no} buttons`,
    `${verb} a confirmation card for "${a.cmd}", ${bVar} banner, row with ${a.ok} (primary) and ${a.no} (danger)`,
    `${a.title} approval card with ${bVar} banner and two action buttons`,
  ][i % 4];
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

// 4. Validator / Diff report cards (with and without explicit diff text) (96)
for (let i = 0; i < 96; i++) {
  const d = DIFF_FIXES[i % DIFF_FIXES.length];
  const bVar = pick(["success", "info"]);
  const verb = pick(VERBS);
  const phr = [
    `${verb} an MCP validator report card with a ${bVar} banner (${d.banner}), a diff block showing one fix, and a row with ${d.ok} (primary) and ${d.no} (ghost) buttons`,
    `${verb} a validator report card for ${d.title} with a ${bVar} banner, diff block, and ${d.ok}/${d.no} buttons`,
    `${verb} a code diff card showing ${d.title} with a ${bVar} banner and a row of two buttons`,
    `diff review card: ${d.banner} banner, ${d.title} diff, ${d.ok} primary and ${d.no} ghost`,
  ][i % 4];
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

// 5. Generic KPI grids with 2, 3, or 4 stats (including underspecified prompts!) (96)
for (let i = 0; i < 96; i++) {
  const d = DOMAINS[i % DOMAINS.length];
  const count = pick([2, 3, 4]);
  const cols = count === 3 ? 3 : 2;
  const stats = shuffle(METRIC_LABELS).slice(0, count);
  const labelsOnly = stats.map((s) => s[0]).join(", ");
  const verb = pick(VERBS);
  const phr = [
    `${verb} a ${d.name} card with a ${cols}-column grid of ${count} stats (${labelsOnly})`,
    `${verb} a KPI overview showing ${labelsOnly}`,
    `${d.name} metrics: ${labelsOnly}`,
  ][i % 3];
  add(phr, {
    type: "card",
    title: d.name,
    desc: d.desc,
    children: [
      { type: "heading", text: pick(HEADINGS) },
      {
        type: "grid",
        cols,
        gap: pick([2, 4]),
        children: stats.map(([label, value, variant]) => ({
          type: "stat",
          label,
          value,
          variant,
        })),
      },
    ],
  });
}

// 6. Simple notification / alert / banner + action rows (72)
for (let i = 0; i < 72; i++) {
  const [v, t] = ALERTS[i % ALERTS.length];
  const [b1, v1, b2, v2] = BUTTON_PAIRS[i % BUTTON_PAIRS.length];
  const heading = HEADINGS[i % HEADINGS.length];
  const isBanner = i % 2 === 0;
  const verb = pick(VERBS);
  const phr = [
    `${verb} a card titled "${heading}" with a ${v} ${isBanner ? "banner" : "alert"} saying "${t}" and a row with ${b1} (${v1}) and ${b2} (${v2}) buttons`,
    `${verb} a ${v} ${isBanner ? "banner" : "alert"} card for ${heading} with ${b1} and ${b2} buttons`,
  ][i % 2];
  add(phr, {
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
  });
}

// 7. Minimal single-action / info cards (36)
for (let i = 0; i < 36; i++) {
  const heading = HEADINGS[i % HEADINGS.length];
  const d = DOMAINS[i % DOMAINS.length];
  const cta = pick(["Open", "View Details", "Continue", "Retry", "Get Started"]);
  const verb = pick(VERBS);
  add(`${verb} a simple ${d.name} card with a heading, short text, and a primary ${cta} button`, {
    type: "card",
    title: d.name,
    desc: d.desc,
    children: [
      { type: "heading", text: heading },
      { type: "text", text: d.desc },
      { type: "button", variant: "primary", text: cta, toast: true },
    ],
  });
}

// Validate every single example strictly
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
