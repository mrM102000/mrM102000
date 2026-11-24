// Builds a header banner for each public project repo, in the same style as the profile.
// Run: node scripts/banners.mjs  -> banners/<repo>.svg (copy into that repo as .github/banner.svg)
import { mkdir, writeFile } from "node:fs/promises";
import { esc, r, C, fontCss, BASE_CSS, PLATINUM, SHEEN, svg, loadIcons, symbol } from "./lib.mjs";

const repos = [
  {
    file: "replybot",
    name: "ReplyBot",
    tagline: "WhatsApp auto-replies for businesses",
    status: "In development",
    art: "icon:whatsapp",
    tech: [],
  },
  {
    file: "routinepilot",
    name: "RoutinePilot",
    tagline: "Daily routines, streaks and an AI mentor",
    status: "Web · Android · iOS",
    art: "ring",
    tech: [["react", "React"], ["typescript", "TypeScript"], ["supabase", "Supabase"], ["tailwindcss", "Tailwind"], ["capacitor", "Capacitor"]],
  },
  {
    file: "supportos",
    name: "SupportOS",
    tagline: "AI customer-support automation platform",
    status: "Live demo · Dashboard · Widget · API",
    art: "icon:headset",
    tech: [["nodedotjs", "Node.js"], ["express", "Express"], ["javascript", "JavaScript"], ["jsonwebtokens", "JWT"], ["render", "Render"]],
  },
];

// Rough Inter Tight advance widths (em), used to space the tech row.
const em = (ch) => /[iljtfrI.]/.test(ch) ? 0.27 : /[mwMW]/.test(ch) ? 0.8 : /[A-Z0-9]/.test(ch) ? 0.64 : /\s/.test(ch) ? 0.25 : 0.52;
const textW = (t, size) => [...t].reduce((a, ch) => a + em(ch) * size, 0);

const icons = await loadIcons();
const W = 1200, H = 400, cx = 955, cy = 200;
await mkdir(new URL("../banners/", import.meta.url), { recursive: true });

for (const p of repos) {
  const used = new Set(p.tech.map(([id]) => id));
  if (p.art.startsWith("icon:")) used.add(p.art.slice(5));

  // Right-hand art inside two orbit rings.
  const art = p.art === "ring"
    ? `<circle cx="${cx}" cy="${cy}" r="74" fill="none" stroke="#242424" stroke-width="10"/>
  <circle cx="${cx}" cy="${cy}" r="74" fill="none" stroke="url(#plat)" stroke-width="10" stroke-linecap="round" class="arc" transform="rotate(-90 ${cx} ${cy})"/>
  <path d="M ${cx - 28} ${cy + 2} l 19 19 l 38 -42" fill="none" stroke="#f2f2f2" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" class="tick"/>`
    : `<use href="#ic-${p.art.slice(5)}" x="${cx - 70}" y="${cy - 70}" width="140" height="140" fill="url(#plat)" class="float tb"/>`;

  let x = 82;
  const tech = p.tech.map(([id, label]) => {
    const g = `<use href="#ic-${id}" x="${r(x)}" y="300" width="22" height="22" fill="#cfcfcf"/><text x="${r(x + 32)}" y="317" class="i tl">${esc(label)}</text>`;
    x += 32 + textW(label, 17) + 30;
    return g;
  }).join("");
  const statusY = p.tech.length ? 362 : 318;

  const css = (await fontCss(["bodoni", "inter300", "inter400", "inter500"])) + BASE_CSS + `
.kick{font-size:14px;letter-spacing:5px;fill:${C.dim}}
.tag{font-size:29px;font-weight:300;fill:#d4d4d4}
.tl{font-size:17px;font-weight:400;fill:#a9a9a9}
.st{font-size:13px;letter-spacing:3.6px;fill:#e2e2e2}
.pulse{animation:pulse 2.2s ease-in-out infinite}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.25}}
.sweep{animation:sweep 7s 1s cubic-bezier(.45,0,.2,1) infinite}
@keyframes sweep{0%{transform:translateX(-420px)}60%,100%{transform:translateX(900px)}}
.float{animation:float 7s ease-in-out infinite}
@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
.arc{stroke-dasharray:465;animation:arc 6s cubic-bezier(.6,0,.2,1) infinite}
@keyframes arc{0%{stroke-dashoffset:465}45%,85%{stroke-dashoffset:116}100%{stroke-dashoffset:465}}
.tick{stroke-dasharray:90;animation:tick 6s ease-out infinite}
@keyframes tick{0%,40%{stroke-dashoffset:90}55%,85%{stroke-dashoffset:0}100%{stroke-dashoffset:90}}
.spin{animation:spin 26s linear infinite;transform-origin:${cx}px ${cy}px}
.spin2{animation:spin 18s linear infinite reverse;transform-origin:${cx}px ${cy}px}
@keyframes spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.arc{stroke-dashoffset:116}.tick{stroke-dashoffset:0}}
`;
  const defs = `
${PLATINUM("plat")}
${SHEEN("sheen")}
${[...used].map((id) => symbol(icons, id)).join("\n")}
<clipPath id="card"><rect width="${W}" height="${H}" rx="28"/></clipPath>
<clipPath id="name"><text x="78" y="212" class="b" font-size="104">${esc(p.name)}</text></clipPath>
<radialGradient id="spot" cx="${cx}" cy="${cy}" r="300" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".5" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#fff" stop-opacity=".4"/></linearGradient>
<filter id="glow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
  const body = `
<g clip-path="url(#card)">
  <rect width="${W}" height="${H}" fill="${C.bg}"/>
  <rect width="${W}" height="${H}" fill="url(#spot)"/>
  <g class="spin"><circle cx="${cx}" cy="${cy}" r="132" fill="none" stroke="url(#ring)"/><circle cx="${cx + 132}" cy="${cy}" r="3" fill="#fff" filter="url(#glow)"/></g>
  <g class="spin2"><circle cx="${cx}" cy="${cy}" r="168" fill="none" stroke="url(#ring)" stroke-opacity=".6" stroke-dasharray="2 7"/><circle cx="${cx}" cy="${cy - 168}" r="2.4" fill="#fff" filter="url(#glow)"/></g>
  ${art}
  <line x1="82" y1="82" x2="118" y2="82" stroke="${C.mid}"/>
  <text x="132" y="88" class="caps kick">Moin Uddeen · Solvux</text>
  <text x="78" y="212" class="b" font-size="104" fill="url(#plat)">${esc(p.name)}</text>
  <g clip-path="url(#name)"><g transform="skewX(-18)"><rect x="0" y="100" width="340" height="140" fill="url(#sheen)" class="sweep"/></g></g>
  <text x="82" y="262" class="i tag">${esc(p.tagline)}</text>
  ${tech}
  <circle cx="88" cy="${statusY - 5}" r="4" fill="#fff" class="pulse"/>
  <text x="102" y="${statusY}" class="caps st">${esc(p.status)}</text>
  <rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="27.5" fill="none" stroke="#1d1d1d"/>
</g>`;
  const out = svg({ w: W, h: H, title: p.name, desc: `${p.name}: ${p.tagline}. ${p.status}.`, css, defs, body });
  await writeFile(new URL(`../banners/${p.file}.svg`, import.meta.url), out);
  console.log(`banners/${p.file}.svg`, `${(out.length / 1024).toFixed(0)} KB`);
}
