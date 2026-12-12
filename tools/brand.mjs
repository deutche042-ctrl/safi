// Safi's brand artwork, drawn from code so every icon is reproducible.
//
// The mark is an "aperture": a cream ring around a short voice waveform. The
// ring says "clear" (safi, صافي); the three bars are the voices that stay.
// It is deliberately unlike the upstream note mark. Each size has its own
// drawing so the bars stay legible at 16 px, where a full waveform would blur.
//
// Usage (from the repository root): node tools/brand.mjs
// Needs @resvg/resvg-js (a build-only dependency; nothing ships to the browser).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

export const INK = "#12332c"; // deep pine: calm, Ramadan-appropriate
export const PAPER = "#f3ecdd"; // warm paper
export const ACCENT = "#8fd3bf"; // mint for secondary marks

// --- the mark -------------------------------------------------------------

// Three rounded bars: a short voice burst. `w` is the bar width, `gap` the
// space between them, `h` the three heights, all in a 100-unit box.
function bars({ w, gap, h, fill, y = 50 }) {
  const total = w * 3 + gap * 2;
  const x0 = 50 - total / 2;
  return h
    .map((height, i) => {
      const x = x0 + i * (w + gap);
      return `<rect x="${x.toFixed(2)}" y="${(y - height / 2).toFixed(2)}" width="${w}" height="${height}" rx="${(w / 2).toFixed(2)}" fill="${fill}"/>`;
    })
    .join("");
}

// The full mark on a rounded tile. `detail` trims the artwork for small sizes.
export function mark({ size = 128, tile = INK, ink = PAPER, detail = "full", radius = 24 } = {}) {
  const ring =
    detail === "full"
      ? `<circle cx="50" cy="50" r="34" stroke="${ink}" stroke-width="6.5" fill="none" opacity="0.45"/>`
      : "";
  const waveform =
    detail === "full"
      ? bars({ w: 8, gap: 7, h: [26, 42, 26], fill: ink })
      : bars({ w: 13, gap: 10, h: [22, 40, 22], fill: ink });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="Safi">
  <rect width="100" height="100" rx="${radius}" fill="${tile}"/>
  ${ring}
  ${waveform}
</svg>
`;
}

// The mark without a tile: transparent, for arbitrary page backgrounds.
export function markBare({ ink = PAPER } = {}) {
  return `<g>
    <circle cx="50" cy="50" r="34" stroke="${ink}" stroke-width="6.5" fill="none" opacity="0.45"/>
    ${bars({ w: 8, gap: 7, h: [26, 42, 26], fill: ink })}
  </g>`;
}

// --- wordmarks ------------------------------------------------------------

// The name is drawn from outlines that tools/wordmark.py produced (HarfBuzz
// shaping, so Arabic joins correctly), never as live text: an extension page or
// a rendered image then needs no font installed to show it.
const FONT = join(ROOT, "marketing/fonts/Tajawal-Bold.ttf");
const OUTLINES = join(ROOT, "marketing/.build");

function outline(language) {
  return JSON.parse(readFileSync(join(OUTLINES, `wm-${language}.json`), "utf8"));
}

// One outlined word as an SVG <g> at a target cap height, placed by its caller.
function wordmarkGroup(language, { fill, height }) {
  const o = outline(language);
  const scale = height / o.height;
  return {
    width: o.width * scale,
    markup: `<g transform="scale(${scale})"><g transform="translate(0 ${o.ascent})"><path d="${o.path}" fill="${fill}"/></g></g>`,
  };
}

function render(svg, width) {
  return new Resvg(svg, {
    font: { fontFiles: [FONT], loadSystemFonts: false, defaultFontFamily: "Tajawal" },
    fitTo: { mode: "width", value: width },
  }).render();
}

// Lockup: mark + wordmark side by side. In Arabic (RTL) the mark sits on the
// right, where reading starts; in English it sits on the left. `tone` picks the
// ink-on-paper or paper-on-ink rendering; `background` fills the canvas so the
// paper tone is never invisible.
export function lockup({ language = "en", rtl = false, tone = "ink", width = 640, height = 160, size = 96, background = null, tiled = true }) {
  const ink = tone === "ink" ? INK : PAPER;
  const m = 96;
  const pad = 24;
  const gap = 28;
  // Where the mark starts, and from which edge the word hangs.
  const markX = rtl ? width - pad - m : pad;
  const w = wordmarkGroup(language, { fill: ink, height: size });
  const textX = rtl ? markX - gap - w.width : markX + m + gap;
  const textY = (height - size) / 2;
  const bg = background ? `<rect width="${width}" height="${height}" fill="${background}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  ${bg}
  <g transform="translate(${markX} ${(height - m) / 2}) scale(${m / 100})">${tiled ? `<rect width="100" height="100" rx="24" fill="${PAPER}"/>${markBare({ ink: INK })}` : markBare({ ink })}</g>
  <g transform="translate(${textX} ${textY})">${w.markup}</g>
</svg>
`;
}

// --- write ----------------------------------------------------------------

const iconsDir = join(ROOT, "extension/icons");
const brandDir = join(ROOT, "assets/brand");
mkdirSync(iconsDir, { recursive: true });
mkdirSync(brandDir, { recursive: true });

// Extension icons: 16 and 32 get the trimmed drawing so the bars stay clear.
for (const size of [16, 32, 48, 128]) {
  const detail = size <= 32 ? "trim" : "full";
  const radius = size <= 32 ? 26 : 24;
  const svg = mark({ size, detail, radius });
  writeFileSync(join(iconsDir, `icon-${size}.png`), render(svg, size).asPng());
}
writeFileSync(join(iconsDir, "icon.svg"), mark({ size: 128 }));

// Wordmarks for docs, marketing and the popup (ink on paper, paper on ink;
// Arabic and English). The popup loads the two in extension/icons/.
for (const [name, language, rtl] of [
  ["safi-logo", "en", false],
  ["safi-logo-ar", "ar", true],
]) {
  for (const tone of ["ink", "paper"]) {
    // paper ink needs the dark tile behind it to be visible at all
    const background = tone === "paper" ? INK : null;
    const svg = lockup({ language, rtl, tone, width: 640, height: 160, background });
    writeFileSync(join(brandDir, `${name}-${tone}.svg`), svg);
    writeFileSync(join(brandDir, `${name}-${tone}.png`), render(svg, 1280).asPng());
    // The popup header: transparent (no tile), so it sits on either theme.
    writeFileSync(join(iconsDir, `${name}-${tone}.svg`),
      lockup({ language, rtl, tone, width: 640, height: 160, background: null, tiled: false }));
  }
}

console.log("wrote extension/icons/icon-{16,32,48,128}.png, icon.svg, assets/brand/safi-logo{,-ar}-{ink,paper}.{svg,png}");
