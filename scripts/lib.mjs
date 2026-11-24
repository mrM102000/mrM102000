// Shared design tokens and SVG helpers for every generated picture.
import { readFile, writeFile, readdir } from "node:fs/promises";

export const here = (p) => new URL(p, import.meta.url);
export const b64 = async (p) => (await readFile(here(p))).toString("base64");
export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const r = (n) => Math.round(n * 1000) / 1000;
export const pct = (t, T) => `${r((t / T) * 100)}%`;

// ---------- shared design tokens ----------
export const C = {
  bg: "#050505",
  line: "#232323",
  dim: "#5f5f5f",
  mid: "#9d9d9d",
  hi: "#ececec",
};

export const FONTS = {
  bodoni: ["B", "bodoni-500.woff2", 500, "normal"],
  bodoniItalic: ["B", "bodoni-italic-400.woff2", 400, "italic"],
  inter300: ["I", "inter-300.woff2", 300, "normal"],
  inter400: ["I", "inter-400.woff2", 400, "normal"],
  inter500: ["I", "inter-500.woff2", 500, "normal"],
  inter600: ["I", "inter-600.woff2", 600, "normal"],
};
export async function fontCss(keys) {
  const out = [];
  for (const k of keys) {
    const [family, file, weight, style] = FONTS[k];
    out.push(`@font-face{font-family:'${family}';src:url(data:font/woff2;base64,${await b64(`fonts/${file}`)}) format('woff2');font-weight:${weight};font-style:${style}}`);
  }
  return out.join("");
}

// Base CSS shared by every SVG. Under reduced motion, animations stop and each element
// falls back to its resting (fully shown) style.
export const BASE_CSS = `
.b{font-family:'B',Didot,'Bodoni MT',Georgia,serif}
.i{font-family:'I','Inter Tight',Inter,'Segoe UI',Helvetica,Arial,sans-serif}
.caps{font-family:'I','Inter Tight',Inter,'Segoe UI',Helvetica,Arial,sans-serif;font-weight:500;text-transform:uppercase}
.tb{transform-box:fill-box;transform-origin:center}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
`;

// Chrome-like platinum fill (vertical) used for display type.
export const PLATINUM = (id, x1 = 0, y1 = 0, x2 = 0, y2 = 1) => `
<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">
  <stop offset="0" stop-color="#fbfbfb"/>
  <stop offset=".42" stop-color="#d4d4d4"/>
  <stop offset=".56" stop-color="#8e8e8e"/>
  <stop offset=".78" stop-color="#cfcfcf"/>
  <stop offset="1" stop-color="#f2f2f2"/>
</linearGradient>`;

// A soft diagonal band of light, moved across text by the .sweep animation.
export const SHEEN = (id) => `
<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="#fff" stop-opacity="0"/>
  <stop offset=".45" stop-color="#fff" stop-opacity="0"/>
  <stop offset=".5" stop-color="#fff" stop-opacity=".95"/>
  <stop offset=".55" stop-color="#fff" stop-opacity="0"/>
  <stop offset="1" stop-color="#fff" stop-opacity="0"/>
</linearGradient>`;

export function svg({ w, h, title, desc, css, defs, body }) {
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
export function win(name, a, b, T, fade = 0.35, extra = { from: "", to: "" }) {
  const k = [];
  const at = (t) => pct(Math.max(0, Math.min(T, t)), T);
  if (a <= 0) k.push(`0%{opacity:0;${extra.from}}`, `${at(fade)}{opacity:1;${extra.to}}`);
  else k.push(`0%,${at(a)}{opacity:0;${extra.from}}`, `${at(a + fade)}{opacity:1;${extra.to}}`);
  if (b >= T) k.push(`100%{opacity:1;${extra.to}}`);
  else k.push(`${at(b - fade)}{opacity:1;${extra.to}}`, `${at(b)},100%{opacity:0;${extra.from}}`);
  return `@keyframes ${name}{${k.join("")}}`;
}

// ---------- icons ----------
export async function loadIcons() {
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
export const symbol = (icons, id) => `<symbol id="ic-${id}" viewBox="${icons[id].viewBox}">${icons[id].inner}</symbol>`;
