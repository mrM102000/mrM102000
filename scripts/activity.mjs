// Builds assets/activity.svg: the last 12 months of contributions as a platinum heatmap with stats.
// Run: node scripts/activity.mjs   (GitHub Actions runs it every day, see .github/workflows/activity.yml)
//
// Data comes from the public contributions calendar, i.e. exactly what visitors see on the profile
// (private work shows as counts only, because "private contributions" is on). If that page ever
// changes shape and GITHUB_TOKEN is set, the GraphQL API is used instead.
import { writeFile } from "node:fs/promises";
import { esc, r, C, fontCss, BASE_CSS, PLATINUM, svg } from "./lib.mjs";

const USER = process.env.PROFILE_USER ?? "mrM102000";

async function fromHtml() {
  const res = await fetch(`https://github.com/users/${USER}/contributions`, { headers: { "User-Agent": "profile-activity" } });
  if (!res.ok) throw new Error(`contributions page: HTTP ${res.status}`);
  const html = await res.text();
  const counts = new Map();
  for (const m of html.matchAll(/<tool-tip[^>]*\bfor="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) {
    const n = m[2].match(/^(\d[\d,]*) contributions?/);
    counts.set(m[1], n ? Number(n[1].replace(/,/g, "")) : 0);
  }
  const days = [];
  for (const m of html.matchAll(/<td\b[^>]*>/g)) {
    const tag = m[0];
    const date = tag.match(/data-date="([\d-]+)"/)?.[1];
    const level = tag.match(/data-level="(\d)"/)?.[1];
    const id = tag.match(/\bid="([^"]+)"/)?.[1];
    if (date && level !== undefined) days.push({ date, level: Number(level), count: counts.get(id) ?? (Number(level) ? 1 : 0) });
  }
  return days;
}

async function fromGraphql() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("no GITHUB_TOKEN for the GraphQL fallback");
  const query = `query($u:String!){user(login:$u){contributionsCollection{contributionCalendar{weeks{contributionDays{date contributionCount contributionLevel}}}}}}`;
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "User-Agent": "profile-activity" },
    body: JSON.stringify({ query, variables: { u: USER } }),
  });
  const json = await res.json();
  const weeks = json?.data?.user?.contributionsCollection?.contributionCalendar?.weeks;
  if (!weeks) throw new Error(`GraphQL: ${JSON.stringify(json).slice(0, 200)}`);
  const L = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
  return weeks.flatMap((w) => w.contributionDays.map((d) => ({ date: d.date, level: L[d.contributionLevel] ?? 0, count: d.contributionCount })));
}

let days;
try {
  days = await fromHtml();
  if (days.length < 300) throw new Error(`only ${days.length} days parsed`);
} catch (e) {
  console.warn(`HTML calendar failed (${e.message}); trying GraphQL`);
  days = await fromGraphql();
}
days.sort((a, b) => a.date.localeCompare(b.date));

// ---------- stats ----------
const total = days.reduce((a, d) => a + d.count, 0);
const active = days.filter((d) => d.count > 0).length;
let longest = 0, run = 0;
for (const d of days) { run = d.count > 0 ? run + 1 : 0; longest = Math.max(longest, run); }
const best = Math.max(0, ...days.map((d) => d.count));

// ---------- layout ----------
const W = 1200, H = 440;
const gx = 80, gy = 150, gw = 1040;
const first = new Date(`${days[0].date}T00:00:00Z`);
const weekday = first.getUTCDay(); // calendar columns start on Sunday
const cols = Math.ceil((days.length + weekday) / 7);
const step = gw / cols, cell = Math.min(step - 3.6, 16.5);
const fills = ["#141414", "#3b3b3b", "#707070", "#b4b4b4", "#f3f3f3"];

const cells = [];
const lit = [];
const months = [];
days.forEach((d, i) => {
  const k = i + weekday, col = Math.floor(k / 7), row = k % 7;
  const x = r(gx + col * step), y = r(gy + row * step);
  const delay = (0.25 + col * 0.018).toFixed(3);
  cells.push(`<rect x="${x}" y="${y}" width="${r(cell)}" height="${r(cell)}" rx="3.5" fill="${fills[d.level]}" class="c" style="animation-delay:${delay}s"><title>${d.count} on ${d.date}</title></rect>`);
  if (d.level > 0) lit.push(`<rect x="${x}" y="${y}" width="${r(cell)}" height="${r(cell)}" rx="3.5"/>`);
});

// Month labels: where a column starts a new month (at least 3 columns apart so they never touch).
const colStart = [];
days.forEach((d, i) => { const col = Math.floor((i + weekday) / 7); colStart[col] ??= d.date; });
colStart.forEach((date, col) => {
  if (col && date.slice(0, 7) === colStart[col - 1].slice(0, 7)) return;
  if (months.length && col - months.at(-1).col < 3) return;
  months.push({ col, label: new Date(`${date}T00:00:00Z`).toLocaleString("en", { month: "short", timeZone: "UTC" }) });
});

const stats = [
  { v: total.toLocaleString("en"), l: "Contributions" },
  { v: active, l: "Active days" },
  { v: longest, l: longest === 1 ? "Day longest streak" : "Days longest streak" },
  { v: best, l: "On the busiest day" },
];
const colW = 1040 / stats.length;
const updated = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const css = (await fontCss(["bodoni", "inter400", "inter500"])) + BASE_CSS + `
.kick{font-size:14px;letter-spacing:5px;fill:${C.dim}}
.mon{font-size:13px;fill:${C.dim};letter-spacing:.4px}
.lbl{font-size:13px;letter-spacing:3.2px;fill:${C.dim}}
.c{animation:pop .9s cubic-bezier(.2,.7,.2,1) both}
@keyframes pop{from{opacity:0}to{opacity:1}}
.beam{animation:beam 9s 1.4s cubic-bezier(.45,0,.25,1) infinite}
@keyframes beam{0%{transform:translateX(-180px)}60%,100%{transform:translateX(1260px)}}
`;
const defs = `
${PLATINUM("plat")}
<clipPath id="card"><rect width="${W}" height="${H}" rx="28"/></clipPath>
<clipPath id="lit">${lit.join("")}</clipPath>
<linearGradient id="glow" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="#fff" stop-opacity="0"/>
  <stop offset=".5" stop-color="#fff" stop-opacity=".95"/>
  <stop offset="1" stop-color="#fff" stop-opacity="0"/>
</linearGradient>`;
const body = `
<g clip-path="url(#card)">
  <rect width="${W}" height="${H}" fill="${C.bg}"/>
  <text x="80" y="70" class="caps kick">Activity</text>
  <text x="1120" y="70" text-anchor="end" class="caps kick">Last 12 months · updated ${esc(updated)}</text>
  <line x1="80" y1="96" x2="1120" y2="96" stroke="${C.line}"/>
  ${months.map((m) => `<text x="${r(gx + m.col * step)}" y="${gy - 14}" class="i mon">${m.label}</text>`).join("")}
  ${cells.join("\n  ")}
  <g clip-path="url(#lit)"><rect x="0" y="${gy - 10}" width="160" height="${r(7 * step + 20)}" fill="url(#glow)" class="beam"/></g>
  <line x1="80" y1="${r(gy + 7 * step + 22)}" x2="1120" y2="${r(gy + 7 * step + 22)}" stroke="${C.line}"/>
  ${stats.map((s, n) => {
    const x = r(80 + colW * n + colW / 2);
    return `<text x="${x}" y="${r(gy + 7 * step + 92)}" text-anchor="middle" class="b" font-size="54" fill="url(#plat)">${esc(s.v)}</text>
  <text x="${x}" y="${r(gy + 7 * step + 124)}" text-anchor="middle" class="caps lbl">${esc(s.l)}</text>${n ? `<line x1="${r(80 + colW * n)}" y1="${r(gy + 7 * step + 46)}" x2="${r(80 + colW * n)}" y2="${r(gy + 7 * step + 128)}" stroke="${C.line}"/>` : ""}`;
  }).join("\n  ")}
  <rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="27.5" fill="none" stroke="#1d1d1d"/>
</g>`;

await writeFile(new URL("../assets/activity.svg", import.meta.url), svg({
  w: W, h: H,
  title: "Activity",
  desc: `${total} contributions in the last 12 months across ${active} active days. Longest streak ${longest} days. Busiest day ${best} contributions.`,
  css, defs, body,
}));
console.log({ days: days.length, total, active, longest, best });
