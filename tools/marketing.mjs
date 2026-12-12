// Marketing artwork for Safi, drawn from code so every image is reproducible.
//
// Output: marketing/out/*.png — social card, store promo tile, square feature
// cards — each in English and Arabic. Copy lives in marketing/copy-en.md and
// marketing/copy-ar.md; this script only draws.
//
// Honest by construction: no star ratings, no user counts, no testimonials, no
// screenshots of YouTube. The cards carry the mark, the name and one true
// sentence each.
//
// Usage (from the repository root): node tools/marketing.mjs
// Needs @resvg/resvg-js (build-only; nothing ships to the browser).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const OUT = join(ROOT, "marketing/out");
mkdirSync(OUT, { recursive: true });

const INK = "#12332c";
const PAPER = "#f3ecdd";
const MINT = "#8fd3bf";
const FONT = join(ROOT, "marketing/fonts/Tajawal-Bold.ttf");
const FONT_R = join(ROOT, "marketing/fonts/Tajawal-Regular.ttf");

// --- outlined wordmarks (HarfBuzz-shaped by tools/wordmark.py) -------------

function outline(language) {
  return JSON.parse(readFileSync(join(ROOT, "marketing/.build", `wm-${language}.json`), "utf8"));
}

// One word as a path scaled to a target cap height, anchored so that the group
// at x is that many pixels wide starting there (or ending there, for RTL).
function word(language, { fill, height, x, y }) {
  const o = outline(language);
  const scale = height / o.height;
  return `<g transform="translate(${x} ${y}) scale(${scale})"><path d="${o.path}" fill="${fill}"/></g>`;
}

function wordWidth(language, height) {
  const o = outline(language);
  return o.width * (height / o.height);
}

// --- the mark -------------------------------------------------------------

function markGroup({ x, y, size, ink = PAPER, tile = INK, ring = true }) {
  const s = size / 100;
  const bars = [[26, 42, 26]]
    .map(() => "")
    .join("");
  const barW = 8,
    gap = 7,
    h = [26, 42, 26];
  const total = barW * 3 + gap * 2;
  const x0 = 50 - total / 2;
  const rects = h
    .map((height, i) => {
      const bx = x0 + i * (barW + gap);
      return `<rect x="${bx.toFixed(2)}" y="${(50 - height / 2).toFixed(2)}" width="${barW}" height="${height}" rx="${(barW / 2).toFixed(2)}" fill="${ink}"/>`;
    })
    .join("");
  const ringEl = ring
    ? `<circle cx="50" cy="50" r="34" stroke="${ink}" stroke-width="6.5" fill="none" opacity="0.45"/>`
    : "";
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <rect width="100" height="100" rx="24" fill="${tile}"/>
    ${ringEl}
    ${rects}
  </g>`;
}

// --- one card -------------------------------------------------------------

// headline (string, may be Arabic), sub (string), language, tone
function card({ width, height, language, headline, sub, tone = "ink", markSize = 0 }) {
  const rtl = language === "ar";
  const bg = tone === "ink" ? INK : PAPER;
  const fg = tone === "ink" ? PAPER : INK;
  const accent = tone === "ink" ? MINT : "#2f6d5e";
  const m = markSize || Math.round(height * 0.16);
  const nameH = Math.round(height * 0.13);
  const headH = Math.round(height * 0.085);
  const subH = Math.round(height * 0.05);

  // Layout: mark at the top, then name, then headline, then sub.
  const cx = width / 2;
  const markTop = Math.round(height * 0.13);
  const nameTop = markTop + m + Math.round(height * 0.06);
  const headTop = nameTop + nameH + Math.round(height * 0.05);
  const subTop = headTop + headH + Math.round(height * 0.04);

  const nameW = wordWidth(language, nameH);
  const nameX = cx - nameW / 2;

  // Headline and sub are drawn with the real font (Tajawal), not outlines,
  // because they are sentences, not brand marks.
  const headAnchor = "middle";
  const textAttrs = rtl ? 'direction="rtl" text-anchor="middle"' : 'text-anchor="middle"';
  const family = "Tajawal";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="${bg}"/>
  <rect x="0" y="0" width="${width}" height="${Math.round(height * 0.012)}" fill="${accent}"/>
  ${markGroup({ x: cx - m / 2, y: markTop, size: m, ink: tone === "ink" ? INK : PAPER, tile: tone === "ink" ? PAPER : INK, ring: true })}
  ${word(language, { fill: fg, height: nameH, x: nameX, y: nameTop + nameH * 0.75 })}
  <text x="${cx}" y="${headTop + headH * 0.8}" font-family="${family}" font-size="${headH}" fill="${fg}" ${textAttrs} font-weight="700">${esc(headline)}</text>
  <text x="${cx}" y="${subTop + subH * 0.85}" font-family="${family}" font-size="${subH}" fill="${accent}" ${textAttrs}>${esc(sub)}</text>
</svg>`;
}

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function render(svg, width) {
  return new Resvg(svg, {
    font: {
      fontFiles: [FONT, FONT_R],
      loadSystemFonts: false,
      defaultFontFamily: "Tajawal",
    },
    fitTo: { mode: "width", value: width },
  }).render();
}

const COPY = {
  en: {
    name: "Safi",
    tag: "keeps the voices, quiets the music",
    social: ["Watch YouTube with the music silenced", "on your device, no account, no server"],
    tile: ["Quieter background music", "your video, minus the soundtrack"],
    feature: ["Turn it on once", "then watch as usual"],
    privacy: ["Nothing leaves your device", "no account, no telemetry, no network"],
  },
  ar: {
    name: "صافي",
    tag: "يُبقي الأصوات ويُسكت الموسيقى",
    social: ["شاهد YouTube بلا موسيقى خلفية", "على جهازك، بلا حساب ولا خادم"],
    tile: ["موسيقى خلفية أهدأ", "فيديوك من دون الموسيقى"],
    feature: ["فعّلها مرة واحدة", "ثم شاهد كالمعتاد"],
    privacy: ["لا شيء يغادر جهازك", "بلا حساب ولا قياسات ولا شبكة"],
  },
};

const jobs = [
  { name: "social", width: 1280, height: 640, tone: "ink", lines: "social" },
  { name: "promo-tile", width: 440, height: 280, tone: "ink", lines: "tile" },
  { name: "feature", width: 1080, height: 1080, tone: "paper", lines: "feature" },
  { name: "privacy", width: 1080, height: 1080, tone: "ink", lines: "privacy" },
];

for (const [language, copy] of Object.entries(COPY)) {
  for (const job of jobs) {
    // The promo tile is tiny: drop the sub-line and shrink text.
    const tight = job.width <= 500;
    const svg = card({
      width: job.width,
      height: job.height,
      language,
      headline: copy[job.lines][0],
      sub: tight ? "" : copy[job.lines][1],
      tone: job.tone,
      markSize: tight ? Math.round(job.height * 0.22) : 0,
    });
    const png = render(svg, job.width);
    const file = join(OUT, `${job.name}-${language}.png`);
    writeFileSync(file, png.asPng());
  }
}

console.log(`wrote ${Object.keys(COPY).length * jobs.length} images to marketing/out/`);
