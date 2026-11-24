// Builds every animated SVG in assets/ from the fonts, icons and pictures in scripts/.
// Run: node scripts/build.mjs
// SVGs on GitHub load as <img>, so everything (fonts, pictures, icons) is embedded and
// all motion is CSS or SMIL. No scripts, no external requests.
import { readFile, writeFile, readdir } from "node:fs/promises";

const here = (p) => new URL(p, import.meta.url);
const b64 = async (p) => (await readFile(here(p))).toString("base64");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const r = (n) => Math.round(n * 1000) / 1000;
const pct = (t, T) => `${r((t / T) * 100)}%`;

// ---------- shared design tokens ----------
const C = {
  bg: "#050505",
  line: "#232323",
  dim: "#5f5f5f",
  mid: "#9d9d9d",
  hi: "#ececec",
};

const FONTS = {
  bodoni: ["B", "bodoni-500.woff2", 500, "normal"],
  bodoniItalic: ["B", "bodoni-italic-400.woff2", 400, "italic"],
  inter300: ["I", "inter-300.woff2", 300, "normal"],
  inter400: ["I", "inter-400.woff2", 400, "normal"],
  inter500: ["I", "inter-500.woff2", 500, "normal"],
  inter600: ["I", "inter-600.woff2", 600, "normal"],
};
async function fontCss(keys) {
  const out = [];
  for (const k of keys) {
    const [family, file, weight, style] = FONTS[k];
    out.push(`@font-face{font-family:'${family}';src:url(data:font/woff2;base64,${await b64(`fonts/${file}`)}) format('woff2');font-weight:${weight};font-style:${style}}`);
  }
  return out.join("");
}

// Base CSS shared by every SVG. Under reduced motion, animations stop and each element
// falls back to its resting (fully shown) style.
const BASE_CSS = `
.b{font-family:'B',Didot,'Bodoni MT',Georgia,serif}
.i{font-family:'I','Inter Tight',Inter,'Segoe UI',Helvetica,Arial,sans-serif}
.caps{font-family:'I','Inter Tight',Inter,'Segoe UI',Helvetica,Arial,sans-serif;font-weight:500;text-transform:uppercase}
.tb{transform-box:fill-box;transform-origin:center}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
`;

// Chrome-like platinum fill (vertical) used for display type.
const PLATINUM = (id, x1 = 0, y1 = 0, x2 = 0, y2 = 1) => `
<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">
  <stop offset="0" stop-color="#fbfbfb"/>
  <stop offset=".42" stop-color="#d4d4d4"/>
  <stop offset=".56" stop-color="#8e8e8e"/>
  <stop offset=".78" stop-color="#cfcfcf"/>
  <stop offset="1" stop-color="#f2f2f2"/>
</linearGradient>`;

// A soft diagonal band of light, moved across text by the .sweep animation.
const SHEEN = (id) => `
<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="#fff" stop-opacity="0"/>
  <stop offset=".45" stop-color="#fff" stop-opacity="0"/>
  <stop offset=".5" stop-color="#fff" stop-opacity=".95"/>
  <stop offset=".55" stop-color="#fff" stop-opacity="0"/>
  <stop offset="1" stop-color="#fff" stop-opacity="0"/>
</linearGradient>`;

function svg({ w, h, title, desc, css, defs, body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="t d">
<title id="t">${esc(title)}</title>
<desc id="d">${esc(desc)}</desc>
<style>${css}</style>
<defs>${defs}</defs>
${body}
</svg>
`;
}

// Opacity keyframes: hidden, fade in at `a`, hold, fade out by `b` (seconds in a cycle of T).
function win(name, a, b, T, fade = 0.35, extra = { from: "", to: "" }) {
  const k = [];
  const at = (t) => pct(Math.max(0, Math.min(T, t)), T);
  if (a <= 0) k.push(`0%{opacity:0;${extra.from}}`, `${at(fade)}{opacity:1;${extra.to}}`);
  else k.push(`0%,${at(a)}{opacity:0;${extra.from}}`, `${at(a + fade)}{opacity:1;${extra.to}}`);
  if (b >= T) k.push(`100%{opacity:1;${extra.to}}`);
  else k.push(`${at(b - fade)}{opacity:1;${extra.to}}`, `${at(b)},100%{opacity:0;${extra.from}}`);
  return `@keyframes ${name}{${k.join("")}}`;
}

// ---------- icons ----------
async function loadIcons() {
  const icons = {};
  for (const f of await readdir(here("icons"))) {
    const raw = await readFile(here(`icons/${f}`), "utf8");
    const viewBox = raw.match(/viewBox="([^"]+)"/)[1];
    const inner = raw
      .replace(/^[\s\S]*?<svg[^>]*>/, "")
      .replace(/<\/svg>\s*$/, "")
      .replace(/<title>[\s\S]*?<\/title>/g, "")
      .replace(/\s(fill|class)="[^"]*"/g, "")
      .trim();
    icons[f.replace(/\.svg$/, "")] = { viewBox, inner };
  }
  // MQL5 has no official mark; three candlesticks stand in for it.
  icons.candles = {
    viewBox: "0 0 24 24",
    inner: '<path d="M5 3h1.5v4H8v9H6.5v5H5v-5H3.5V7H5zM11.25 6h1.5v3h1.5v7h-1.5v4h-1.5v-4h-1.5V9h1.5zM17.5 2H19v5h1.5v8H19v6h-1.5v-6H16V7h1.5z"/>',
  };
  return icons;
}
const symbol = (icons, id) => `<symbol id="ic-${id}" viewBox="${icons[id].viewBox}">${icons[id].inner}</symbol>`;

// =====================================================================================
// HERO
// =====================================================================================
async function hero() {
  const W = 1200, H = 600;
  const portrait = await b64("src/moin-bw-1080.webp");

  // "Who is Moin?", five guesses (each one is a field he really works in), the verdict, the answer.
  const T = 17;
  const seq = [
    { text: "Who is Moin?", cls: "b it", size: 46, a: 0, b: 2.4, fill: C.hi },
    { text: "A real estate consultant?", a: 2.4, b: 3.9 },
    { text: "A trader?", a: 3.9, b: 5.4 },
    { text: "An AI developer?", a: 5.4, b: 6.9 },
    { text: "An e-commerce seller?", a: 6.9, b: 8.4 },
    { text: "A CEO?", a: 8.4, b: 9.9 },
    { text: "Not average.", cls: "b it", size: 46, a: 9.9, b: 11.9, fill: C.hi },
    { text: "ENTREPRENEUR", cls: "i ent", size: 38, a: 11.9, b: T, fill: "url(#plat-h)", final: true },
  ];
  const seqCss = seq
    .map((s, n) => win(`q${n}`, s.a, s.b, T, 0.32, { from: "transform:translateY(10px)", to: "transform:translateY(0)" }) + `.q${n}{animation:q${n} ${T}s cubic-bezier(.2,.7,.2,1) infinite}`)
    .join("\n");
  const seqSvg = seq
    .map((s, n) => `<text x="74" y="496" class="${s.cls ?? "i guess"} tb q${n}${s.final ? " fin" : ""}" font-size="${s.size ?? 32}" fill="${s.fill ?? "#cfcfcf"}">${esc(s.text)}</text>`)
    .join("\n  ");

  // Dust: a few points of light around the portrait, twinkling out of step.
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const dust = Array.from({ length: 38 }, (_, n) => {
    const x = 660 + rand() * 520, y = 30 + rand() * 520, rr = 0.6 + rand() * 1.5;
    const d = (rand() * 6).toFixed(2), dur = (3 + rand() * 4).toFixed(2);
    return `<circle cx="${r(x)}" cy="${r(y)}" r="${r(rr)}" fill="#fff" class="tw" style="animation-delay:-${d}s;animation-duration:${dur}s"/>`;
  }).join("");

  // Orbit rings around the portrait. Each ring is drawn twice: the far half behind him, the near
  // half in front, so he sits inside the orbit (as on moinuddeen.netlify.app).
  const rings = [
    { rx: 300, ry: 64, tilt: -13, dur: 14, w: 1.1, o: 0.55 },
    { rx: 236, ry: 46, tilt: 9, dur: 10, w: 0.9, o: 0.35, rev: true },
  ];
  const cx = 880, cy = 372;
  const ellipsePath = (rx, ry, rev) => rev
    ? `M ${rx} 0 A ${rx} ${ry} 0 1 0 ${-rx} 0 A ${rx} ${ry} 0 1 0 ${rx} 0`
    : `M ${-rx} 0 A ${rx} ${ry} 0 1 0 ${rx} 0 A ${rx} ${ry} 0 1 0 ${-rx} 0`;
  const ring = (g, half) => `
  <g transform="translate(${cx} ${cy}) rotate(${g.tilt})">
    <g class="sway" style="animation-duration:${g.dur * 1.7}s">
    <g clip-path="url(#${half})">
      <ellipse rx="${g.rx}" ry="${g.ry}" fill="none" stroke="url(#ring)" stroke-width="${g.w}" opacity="${g.o}"/>
      <circle r="3.2" fill="#fff" filter="url(#glow)">
        <animateMotion dur="${g.dur}s" repeatCount="indefinite" path="${ellipsePath(g.rx, g.ry, g.rev)}"/>
      </circle>
    </g>
    </g>
  </g>`;

  const css = (await fontCss(["bodoni", "bodoniItalic", "inter300", "inter500", "inter600"])) + BASE_CSS + `
.it{font-style:italic;font-weight:400}
.guess{font-weight:300;letter-spacing:.3px}
.ent{font-weight:600;letter-spacing:11px}
.kick{font-size:16px;letter-spacing:5.5px;fill:${C.mid}}
.fields{font-size:14px;letter-spacing:3.6px;fill:${C.dim}}
.q0,.q1,.q2,.q3,.q4,.q5,.q6{opacity:0}
${seqCss}
.sweep{animation:sweep 7s cubic-bezier(.45,0,.2,1) infinite}
@keyframes sweep{0%,18%{transform:translateX(-640px)}62%,100%{transform:translateX(720px)}}
.rise{animation:rise 1.6s cubic-bezier(.2,.7,.2,1) both}
.rise2{animation:rise 1.6s .18s cubic-bezier(.2,.7,.2,1) both}
@keyframes rise{from{opacity:0;transform:translateY(26px)}to{opacity:1;transform:none}}
.draw{stroke-dasharray:520;animation:draw 2.2s .5s cubic-bezier(.6,0,.2,1) both}
@keyframes draw{from{stroke-dashoffset:520}to{stroke-dashoffset:0}}
.glint{animation:glint 5s 2.6s ease-in-out infinite;opacity:0}
@keyframes glint{0%{transform:translateX(0);opacity:0}10%{opacity:1}60%{opacity:1}70%,100%{transform:translateX(414px);opacity:0}}
.float{animation:float 9s ease-in-out infinite}
@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-9px)}}
.sway{animation:sway 20s ease-in-out infinite}
@keyframes sway{0%,100%{transform:rotate(0)}50%{transform:rotate(3deg)}}
.tw{animation:tw 5s ease-in-out infinite;opacity:.15}
@keyframes tw{0%,100%{opacity:.08}50%{opacity:.75}}
.halo{animation:halo 8s ease-in-out infinite}
@keyframes halo{0%,100%{opacity:.75}50%{opacity:1}}
@media (prefers-reduced-motion:reduce){.q0,.q1,.q2,.q3,.q4,.q5,.q6{opacity:0}.fin{opacity:1}.glint{opacity:0}}
`;

  const defs = `
${PLATINUM("plat")}
${PLATINUM("plat-h", 0, 0, 1, 0)}
${SHEEN("sheen")}
<linearGradient id="ring" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="#fff" stop-opacity=".05"/>
  <stop offset=".5" stop-color="#fff" stop-opacity=".9"/>
  <stop offset="1" stop-color="#fff" stop-opacity=".05"/>
</linearGradient>
<radialGradient id="spot" cx="${cx}" cy="300" r="420" gradientUnits="userSpaceOnUse">
  <stop offset="0" stop-color="#fff" stop-opacity=".13"/>
  <stop offset=".55" stop-color="#fff" stop-opacity=".03"/>
  <stop offset="1" stop-color="#fff" stop-opacity="0"/>
</radialGradient>
<radialGradient id="vig" cx=".5" cy=".5" r=".75">
  <stop offset=".6" stop-color="#000" stop-opacity="0"/>
  <stop offset="1" stop-color="#000" stop-opacity=".7"/>
</radialGradient>
<linearGradient id="fadeB" x1="0" y1="0" x2="0" y2="1">
  <stop offset=".78" stop-color="#fff"/>
  <stop offset="1" stop-color="#000"/>
</linearGradient>
<mask id="pmask" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="url(#fadeB)"/>
</mask>
<clipPath id="card"><rect width="${W}" height="${H}" rx="28"/></clipPath>
<clipPath id="back"><rect x="-400" y="-200" width="800" height="200"/></clipPath>
<clipPath id="front"><rect x="-400" y="0" width="800" height="200"/></clipPath>
<clipPath id="name">
  <text x="70" y="250" class="b" font-size="152">Moin</text>
  <text x="74" y="392" class="b it" font-size="152">Uddeen</text>
</clipPath>
<filter id="glow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
`;

  const body = `
<g clip-path="url(#card)">
  <rect width="${W}" height="${H}" fill="${C.bg}"/>
  <rect width="${W}" height="${H}" fill="url(#spot)" class="halo"/>
  ${dust}
  ${rings.map((g) => ring(g, "back")).join("")}
  <g mask="url(#pmask)">
    <g class="float">
      <image href="data:image/webp;base64,${portrait}" x="${cx - 189}" y="-50" width="378" height="680" preserveAspectRatio="xMidYMid meet"/>
    </g>
  </g>
  ${rings.map((g) => ring(g, "front")).join("")}

  <g class="rise">
    <line x1="74" y1="91" x2="112" y2="91" stroke="${C.mid}" stroke-width="1"/>
    <text x="128" y="97" class="caps kick">CEO of Solvux</text>
  </g>
  <g class="rise2">
    <text x="70" y="250" class="b" font-size="152" fill="url(#plat)">Moin</text>
    <text x="74" y="392" class="b it" font-size="152" fill="url(#plat)">Uddeen</text>
    <g clip-path="url(#name)"><g transform="skewX(-18)"><rect x="-100" y="100" width="700" height="320" fill="url(#sheen)" class="sweep"/></g></g>
  </g>
  <line x1="76" y1="432" x2="560" y2="432" stroke="#2c2c2c" stroke-width="1" class="draw"/>
  <rect x="76" y="431" width="70" height="2" fill="url(#plat-h)" class="glint"/>
  ${seqSvg}
  <text x="76" y="560" class="caps fields">AI &amp; Software  ·  Real Estate  ·  Trading  ·  E-commerce</text>
  <rect width="${W}" height="${H}" fill="url(#vig)" pointer-events="none"/>
  <rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="27.5" fill="none" stroke="#1d1d1d"/>
</g>`;

  return svg({
    w: W, h: H,
    title: "Moin Uddeen, CEO of Solvux",
    desc: "Moin Uddeen in a black suit inside slowly turning orbit rings. Who is Moin? A real estate consultant? A trader? An AI developer? An e-commerce seller? A CEO? Not average. Entrepreneur.",
    css, defs, body,
  });
}

// =====================================================================================
// ABOUT: statement + numbers
// =====================================================================================
async function about() {
  const W = 1200, H = 470;
  const line1 = ["I", "don’t", "wait", "for", "opportunities."];
  const T = 11;
  const lit = (n, total) => {
    const a = 0.25 + n * 0.32;
    return `@keyframes w${n}{0%,${pct(a, T)}{fill:#2b2b2b}${pct(a + 0.45, T)},${pct(T - 1.4, T)}{fill:${C.hi}}${pct(T - 0.5, T)},100%{fill:#2b2b2b}}.w${n}{animation:w${n} ${T}s ease-in-out infinite;fill:${C.hi}}`;
  };
  const wordsCss = line1.map((_, n) => lit(n, line1.length)).join("\n");
  const stats = [
    { v: "2.5", l: ["Years in", "AI & software"] },
    { v: "2021", l: ["Trading", "since"] },
    { v: "3.5", l: ["Years in", "e-commerce"] },
    { v: "8", l: ["Months in", "real estate"] },
  ];
  const colW = 1040 / stats.length;
  const statSvg = stats.map((s, n) => {
    const x = 80 + colW * n + colW / 2;
    return `<g class="st" style="animation-delay:${(0.9 + n * 0.15).toFixed(2)}s">
    <text x="${r(x)}" y="352" text-anchor="middle" class="b" font-size="70" fill="url(#plat)">${s.v}</text>
    <text x="${r(x)}" y="392" text-anchor="middle" class="caps lbl">${esc(s.l[0])}</text>
    <text x="${r(x)}" y="414" text-anchor="middle" class="caps lbl">${esc(s.l[1])}</text>
  </g>${n ? `<line x1="${r(80 + colW * n)}" y1="292" x2="${r(80 + colW * n)}" y2="414" stroke="${C.line}"/>` : ""}`;
  }).join("\n  ");

  const css = (await fontCss(["bodoni", "bodoniItalic", "inter500"])) + BASE_CSS + `
.lbl{font-size:13.5px;letter-spacing:3.2px;fill:${C.dim}}
.kick{font-size:14px;letter-spacing:5px;fill:${C.dim}}
${wordsCss}
.build{animation:build ${T}s ease-in-out infinite}
@keyframes build{0%,${pct(1.9, T)}{opacity:0;transform:translateY(14px)}${pct(2.6, T)},${pct(T - 1.4, T)}{opacity:1;transform:none}${pct(T - 0.5, T)},100%{opacity:0;transform:translateY(0)}}
.st{animation:rise 1.4s cubic-bezier(.2,.7,.2,1) both}
@keyframes rise{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
.sweep{animation:sweep 8s 1.5s cubic-bezier(.45,0,.2,1) infinite}
@keyframes sweep{0%{transform:translateX(-300px)}55%,100%{transform:translateX(1300px)}}
`;
  const defs = `
${PLATINUM("plat")}
${SHEEN("sheen")}
<clipPath id="card"><rect width="${W}" height="${H}" rx="28"/></clipPath>
<clipPath id="nums">${stats.map((s, n) => `<text x="${r(80 + colW * n + colW / 2)}" y="352" text-anchor="middle" class="b" font-size="70">${s.v}</text>`).join("")}</clipPath>
<radialGradient id="spot" cx=".5" cy="0" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".07"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`;
  const body = `
<g clip-path="url(#card)">
  <rect width="${W}" height="${H}" fill="${C.bg}"/>
  <rect width="${W}" height="${H}" fill="url(#spot)"/>
  <text x="${W / 2}" y="64" text-anchor="middle" class="caps kick">About</text>
  <text x="${W / 2}" y="146" text-anchor="middle" class="b" font-size="56">${line1.map((w, n) => `<tspan class="w${n}">${esc(w)}</tspan>`).join(" ")}</text>
  <text x="${W / 2}" y="214" text-anchor="middle" class="b it build tb" font-size="56" font-style="italic" font-weight="400" fill="url(#plat)">I build them.</text>
  <line x1="80" y1="262" x2="1120" y2="262" stroke="${C.line}"/>
  ${statSvg}
  <g clip-path="url(#nums)"><g transform="skewX(-18)"><rect x="80" y="270" width="260" height="100" fill="url(#sheen)" class="sweep"/></g></g>
  <rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="27.5" fill="none" stroke="#1d1d1d"/>
</g>`;
  return svg({
    w: W, h: H,
    title: "I don't wait for opportunities. I build them.",
    desc: "2.5 years in AI and software. Trading since 2021. 3.5 years in e-commerce. 8 months in real estate.",
    css, defs, body,
  });
}

// =====================================================================================
// WORK: a cinematic slideshow of real screenshots
// =====================================================================================
async function work() {
  const W = 1200, H = 800;
  const slides = [
    { name: "Solvux", label: "My company", kind: "AI & software company", status: "Live", img: "solvux-home-1600.webp", w: 1600, h: 900 },
    { name: "PEOS", label: "My product", kind: "Private Enterprise Operating System", status: "Live demo", img: "peos-dashboard-1600.webp", w: 1600, h: 900 },
    { name: "PERM Forge AI", label: "Built for Permetheon", kind: "AI automation & CRM platform", status: "In development", img: "permforge-agents-1296.webp", w: 1296, h: 729 },
    { name: "MT5 SmartBot", label: "My trading system", kind: "Automated trading bot", status: "Forward testing", img: "smartbot-chart-1600.webp", w: 1600, h: 900 },
    { name: "Jarvis", label: "My project", kind: "Personal AI assistant", status: "In development", img: "jarvis-ui-1600.webp", w: 1600, h: 900 },
  ];
  const D = 5, F = 0.9, T = D * slides.length;
  const fx = 80, fy = 108, fw = 1040, fh = 585;
  const segGap = 14, segW = (fw - segGap * (slides.length - 1)) / slides.length;

  const css = [];
  const pics = [];
  const texts = [];
  const segs = [];
  for (const [k, s] of slides.entries()) {
    const a = k * D;
    // Pictures: slide 0 is the base layer; each later slide fades in over the one before it.
    if (k > 0) {
      const last = k === slides.length - 1;
      css.push(`@keyframes p${k}{0%,${pct(a, T)}{opacity:0}${pct(a + F, T)}{opacity:1}${last ? `${pct(T - F, T)}{opacity:1}100%{opacity:0}` : `${pct(a + D + F, T)}{opacity:1}${pct(a + D + F + 0.01, T)},100%{opacity:0}`}}.p${k}{animation:p${k} ${T}s linear infinite}`);
    }
    // Slow push-in while the slide is on screen.
    const zEnd = Math.min(T, a + D + F);
    css.push(k
      ? `@keyframes z${k}{0%,${pct(a, T)}{transform:scale(1.07)}${pct(zEnd, T)},100%{transform:scale(1)}}.z${k}{animation:z${k} ${T}s linear infinite}`
      : `@keyframes z0{0%{transform:scale(1.07)}${pct(zEnd, T)},${pct(2 * D, T)}{transform:scale(1)}${pct(2 * D + 0.01, T)},100%{transform:scale(1.07)}}.z0{animation:z0 ${T}s linear infinite}`);
    css.push(win(`t${k}`, a + 0.35, a + D - 0.15, T, 0.45, { from: "transform:translateY(16px)", to: "transform:translateY(0)" }) + `.t${k}{animation:t${k} ${T}s cubic-bezier(.2,.7,.2,1) infinite}`);
    css.push(`@keyframes s${k}{0%${k ? `,${pct(a, T)}` : ""}{transform:scaleX(0)}${pct(a + D, T)},99.6%{transform:scaleX(1)}100%{transform:scaleX(0)}}.s${k}{animation:s${k} ${T}s linear infinite;transform-origin:left;transform-box:fill-box}`);
    css.push(`@keyframes n${k}{0%,100%{fill:${C.dim}}${k ? `${pct(a, T)}{fill:${C.dim}}` : ""}${pct(a + 0.3, T)},${pct(a + D - 0.3, T)}{fill:${C.hi}}${pct(a + D, T)}{fill:${C.dim}}}.n${k}{animation:n${k} ${T}s linear infinite}`);

    // Cover-fit the picture into the frame.
    const scale = Math.max(fw / s.w, fh / s.h);
    const iw = s.w * scale, ih = s.h * scale;
    pics.push(`<g class="${k ? `p${k}` : ""}"><g class="z${k} tb"><image href="data:image/webp;base64,${await b64(`src/${s.img}`)}" x="${r(fx + (fw - iw) / 2)}" y="${r(fy + (fh - ih) / 2)}" width="${r(iw)}" height="${r(ih)}" preserveAspectRatio="xMidYMid slice"/></g></g>`);

    texts.push(`<g class="t${k} tb" opacity="0">
    <text x="${fx + 44}" y="${fy + fh - 128}" class="caps lab">${esc(s.label)}</text>
    <text x="${fx + 40}" y="${fy + fh - 60}" class="b" font-size="70" fill="url(#plat)">${esc(s.name)}</text>
    <text x="${fx + 44}" y="${fy + fh - 26}" class="i kind">${esc(s.kind)}<tspan dx="18" class="pulse">•</tspan><tspan dx="10" class="caps stat">${esc(s.status)}</tspan></text>
  </g>`);
    const sx = fx + k * (segW + segGap);
    segs.push(`<rect x="${r(sx)}" y="728" width="${r(segW)}" height="2" fill="#262626"/><rect x="${r(sx)}" y="728" width="${r(segW)}" height="2" fill="#e9e9e9" class="s${k}"/><text x="${r(sx)}" y="762" class="i seg n${k}">${esc(s.name)}</text>`);
  }

  const style = (await fontCss(["bodoni", "inter400", "inter500"])) + BASE_CSS + `
.kick{font-size:14px;letter-spacing:5px;fill:${C.dim}}
.lab{font-size:14px;letter-spacing:4.4px;fill:#bdbdbd}
.kind{font-size:21px;font-weight:400;fill:#d2d2d2}
.stat{font-size:14px;letter-spacing:3.4px;fill:#f2f2f2}
.seg{font-size:15px;font-weight:400;fill:${C.dim}}
.pulse{animation:pulse 2s ease-in-out infinite;fill:#fff}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.25}}
${css.join("\n")}
@media (prefers-reduced-motion:reduce){.t0{opacity:1}.s0{transform:scaleX(1)}}
`;
  const defs = `
${PLATINUM("plat")}
<clipPath id="card"><rect width="${W}" height="${H}" rx="28"/></clipPath>
<clipPath id="frame"><rect x="${fx}" y="${fy}" width="${fw}" height="${fh}" rx="16"/></clipPath>
<linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#000" stop-opacity=".35"/>
  <stop offset=".16" stop-color="#000" stop-opacity="0"/>
  <stop offset=".36" stop-color="#000" stop-opacity="0"/>
  <stop offset=".66" stop-color="#000" stop-opacity=".88"/>
  <stop offset="1" stop-color="#000" stop-opacity=".97"/>
</linearGradient>
<linearGradient id="shadeL" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="#000" stop-opacity=".55"/>
  <stop offset=".55" stop-color="#000" stop-opacity="0"/>
</linearGradient>`;
  const body = `
<g clip-path="url(#card)">
  <rect width="${W}" height="${H}" fill="${C.bg}"/>
  <text x="${fx}" y="70" class="caps kick">Selected work</text>
  <text x="${fx + fw}" y="70" text-anchor="end" class="caps kick">0${slides.length} ventures</text>
  <g clip-path="url(#frame)">
    <rect x="${fx}" y="${fy}" width="${fw}" height="${fh}" fill="#0c0c0c"/>
    ${pics.join("\n    ")}
    <rect x="${fx}" y="${fy}" width="${fw}" height="${fh}" fill="url(#shade)"/>
    <rect x="${fx}" y="${fy}" width="${fw}" height="${fh}" fill="url(#shadeL)"/>
  </g>
  <rect x="${fx + 0.5}" y="${fy + 0.5}" width="${fw - 1}" height="${fh - 1}" rx="15.5" fill="none" stroke="#fff" stroke-opacity=".08"/>
  ${texts.join("\n  ")}
  ${segs.join("\n  ")}
  <rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="27.5" fill="none" stroke="#1d1d1d"/>
</g>`;
  return svg({
    w: W, h: H,
    title: "Selected work",
    desc: "Real screenshots, one after another: Solvux, my AI and software company (live). PEOS, my Private Enterprise Operating System (live demo). PERM Forge AI, an AI automation and CRM platform built for Permetheon (in development). MT5 SmartBot, my automated trading bot (forward testing). Jarvis, my personal AI assistant (in development).",
    css: style, defs, body,
  });
}

// =====================================================================================
// STACK: two marquee rows of real logos, in platinum
// =====================================================================================
async function stack(icons) {
  const W = 1200, H = 340;
  const rows = [
    [["typescript", "TypeScript"], ["javascript", "JavaScript"], ["python", "Python"], ["php", "PHP"], ["candles", "MQL5"], ["react", "React"], ["nextdotjs", "Next.js"], ["nodedotjs", "Node.js"], ["express", "Express"], ["tailwindcss", "Tailwind CSS"], ["prisma", "Prisma"]],
    [["claude", "Claude"], ["openai", "GPT"], ["googlegemini", "Gemini"], ["ollama", "Ollama"], ["openrouter", "OpenRouter"], ["n8n", "n8n"], ["docker", "Docker"], ["mysql", "MySQL"], ["mongodb", "MongoDB"], ["git", "Git"], ["github", "GitHub"], ["netlify", "Netlify"]],
  ];
  // Rough Inter Tight advance widths (em) - good enough to space the logos evenly.
  const em = (ch) => /[iljtfrI.]/.test(ch) ? 0.27 : /[mwMW]/.test(ch) ? 0.8 : /[A-Z0-9]/.test(ch) ? 0.64 : /s/.test(ch) ? 0.25 : 0.52;
  const labelW = (t) => [...t].reduce((a, ch) => a + em(ch) * 21, 0);
  const gap = 78;
  const used = new Set(rows.flat().map(([id]) => id));
  const rowSvg = (items, y, n) => {
    const xs = [];
    let len = 0;
    for (const [, label] of items) { xs.push(len); len += 46 + labelW(label) + gap; }
    len = Math.round(len);
    const one = items.map(([id, label], k) => `<g transform="translate(${r(xs[k])} 0)"><use href="#ic-${id}" x="0" y="${-17}" width="32" height="32" fill="#dedede"/><text x="46" y="9" class="i nm">${esc(label)}</text></g>`).join("");
    return `<g transform="translate(0 ${y})"><g class="m${n}" style="animation-duration:${n ? 46 : 40}s"><g>${one}</g><g transform="translate(${len} 0)">${one}</g></g></g>
    <style>@keyframes m${n}{from{transform:translateX(${n ? -len : 0}px)}to{transform:translateX(${n ? 0 : -len}px)}}.m${n}{animation:m${n} linear infinite}</style>`;
  };
  const css = (await fontCss(["inter400", "inter500"])) + BASE_CSS + `
.kick{font-size:14px;letter-spacing:5px;fill:${C.dim}}
.nm{font-size:21px;font-weight:400;fill:#bdbdbd;letter-spacing:.2px}
`;
  const defs = `
${[...used].map((id) => symbol(icons, id)).join("\n")}
<clipPath id="card"><rect width="${W}" height="${H}" rx="28"/></clipPath>
<linearGradient id="edge" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="#000"/><stop offset=".14" stop-color="#fff"/><stop offset=".86" stop-color="#fff"/><stop offset="1" stop-color="#000"/>
</linearGradient>
<mask id="fade" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="url(#edge)"/></mask>`;
  const body = `
<g clip-path="url(#card)">
  <rect width="${W}" height="${H}" fill="${C.bg}"/>
  <text x="80" y="70" class="caps kick">Stack</text>
  <text x="1120" y="70" text-anchor="end" class="caps kick">What my projects run on</text>
  <line x1="80" y1="96" x2="1120" y2="96" stroke="${C.line}"/>
  <g mask="url(#fade)">
    ${rowSvg(rows[0], 168, 0)}
    ${rowSvg(rows[1], 262, 1)}
  </g>
  <rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="27.5" fill="none" stroke="#1d1d1d"/>
</g>`;
  return svg({
    w: W, h: H,
    title: "Stack",
    desc: `Languages and frameworks: ${rows[0].map((x) => x[1]).join(", ")}. AI and tools: ${rows[1].map((x) => x[1]).join(", ")}.`,
    css, defs, body,
  });
}

// =====================================================================================
// MOTTO footer
// =====================================================================================
async function motto() {
  const W = 1200, H = 260;
  const words = ["Dream bigger.", "Build better.", "Grow global."];
  const T = 7.5;
  const xs = [250, 600, 950];
  const css = (await fontCss(["bodoniItalic", "inter500"])) + BASE_CSS + `
.kick{font-size:13px;letter-spacing:5px;fill:${C.dim}}
${words.map((_, n) => {
    const a = n * 1.6;
    return `@keyframes m${n}{0%,${pct(a, T)}{opacity:.22}${pct(a + 0.7, T)},${pct(a + 2.4, T)}{opacity:1}${pct(a + 3.4, T)},100%{opacity:.22}}.m${n}{animation:m${n} ${T}s ease-in-out infinite}`;
  }).join("\n")}
.orb{animation:orb 12s linear infinite}
@keyframes orb{from{transform:translateX(-80px)}to{transform:translateX(1280px)}}
`;
  const defs = `
${PLATINUM("plat")}
<clipPath id="card"><rect width="${W}" height="${H}" rx="28"/></clipPath>
<linearGradient id="beam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`;
  const body = `
<g clip-path="url(#card)">
  <rect width="${W}" height="${H}" fill="${C.bg}"/>
  ${words.map((w, n) => `<text x="${xs[n]}" y="128" text-anchor="middle" class="b m${n}" font-size="52" font-style="italic" font-weight="400" fill="url(#plat)">${esc(w)}</text>`).join("\n  ")}
  <line x1="80" y1="178" x2="1120" y2="178" stroke="${C.line}"/>
  <rect x="0" y="177" width="120" height="2" fill="url(#beam)" class="orb"/>
  <text x="${W / 2}" y="222" text-anchor="middle" class="caps kick">Moin Uddeen  ·  CEO of Solvux</text>
  <rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="27.5" fill="none" stroke="#1d1d1d"/>
</g>`;
  return svg({ w: W, h: H, title: "Dream bigger. Build better. Grow global.", desc: "Moin Uddeen, CEO of Solvux.", css, defs, body });
}

// =====================================================================================
// LINK BUTTONS
// =====================================================================================
async function buttons(icons) {
  const W = 216, H = 60;
  const list = [
    { file: "btn-website", label: "Website", icon: "globe2" },
    { file: "btn-linkedin", label: "LinkedIn", icon: "linkedin" },
    { file: "btn-x", label: "X", icon: "x" },
    { file: "btn-email", label: "Email", icon: "gmail" },
    { file: "btn-solvux", label: "Solvux", logo: "solvux-logo-light.webp" },
  ];
  const fonts = await fontCss(["inter500"]);
  const out = {};
  for (const b of list) {
    const inner = b.logo
      ? `<image href="data:image/webp;base64,${await b64(`src/${b.logo}`)}" x="34" y="16" width="${r(28 * 460 / 136)}" height="28"/>`
      : `<use href="#ic-${b.icon}" x="30" y="${H / 2 - 11}" width="22" height="22" fill="#ececec"/><text x="66" y="${H / 2 + 6.5}" class="i lb">${esc(b.label)}</text>`;
    out[b.file] = svg({
      w: W, h: H, title: b.label, desc: `${b.label} link`,
      css: fonts + BASE_CSS + `.lb{font-size:18px;font-weight:500;fill:#ececec;letter-spacing:.6px}
.sh{animation:sh 6s ease-in-out infinite}@keyframes sh{0%,70%{transform:translateX(-120px)}100%{transform:translateX(${W + 40}px)}}`,
      defs: `${b.icon ? symbol(icons, b.icon) : ""}${symbol(icons, "arrow-up-right")}
<clipPath id="pill"><rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="${(H - 2) / 2}"/></clipPath>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`,
      body: `<g clip-path="url(#pill)"><rect width="${W}" height="${H}" fill="#0a0a0a"/><g transform="skewX(-20)"><rect x="0" y="0" width="90" height="${H}" fill="url(#g)" class="sh"/></g></g>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="${(H - 2) / 2}" fill="none" stroke="#333"/>
${inner}
<use href="#ic-arrow-up-right" x="${W - 46}" y="${H / 2 - 8}" width="16" height="16" fill="#8a8a8a"/>`,
    });
  }
  return out;
}

// ---------- write everything ----------
const icons = await loadIcons();
const files = {
  hero: await hero(),
  about: await about(),
  work: await work(),
  stack: await stack(icons),
  motto: await motto(),
  ...(await buttons(icons)),
};
for (const [name, content] of Object.entries(files)) {
  await writeFile(new URL(`../assets/${name}.svg`, import.meta.url), content);
  console.log(`assets/${name}.svg`.padEnd(26), `${(Buffer.byteLength(content) / 1024).toFixed(0)} KB`);
}
