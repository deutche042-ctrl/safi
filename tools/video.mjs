// Generate silent promo videos for Safi by rendering animated SVG frames with
// resvg and encoding them with ffmpeg. No music (Ramadan-appropriate), no
// hand-edited frames — everything is drawn from code.
//
// Usage: node tools/video.mjs
// Output: videos/safi-promo-{ar,en}.mp4 (+ a square social variant)

import { Resvg } from "@resvg/resvg-js";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "videos");
const TMP = path.join(OUT, ".frames");
const FONT = [
  path.join(ROOT, "site/assets/Tajawal-Regular.ttf"),
  path.join(ROOT, "site/assets/Tajawal-Bold.ttf"),
];
const FFMPEG = path.join(ROOT, ".tools/ffmpeg");

const INK = "#12332c";
const PAPER = "#f3ecdd";
const MINT = "#8fd3bf";
const MINT_DEEP = "#2f8f74";

const FPS = 24;

// A "scene" returns an SVG string for a given time t (seconds) in [0, dur].
// We compose one long timeline per language.
function esc(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// ease helpers
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
// 0..1 opacity ramp-in over [a,a+len], ramp-out over [b-len,b]
function win(t, a, b, len = 0.5) {
  return Math.min(smooth((t - a) / len), smooth((b - t) / len));
}

function mark(cx, cy, s, color) {
  // aperture ring + 3 voice bars (matches brand mark)
  const r = 34 * s;
  const bars = [
    [31, 37, 8, 26],
    [46, 29, 8, 42],
    [61, 37, 8, 26],
  ];
  return `<g transform="translate(${cx - 50 * s} ${cy - 50 * s}) scale(${s})">
    <circle cx="50" cy="50" r="34" stroke="${color}" stroke-width="6.5" fill="none" opacity="0.45"/>
    ${bars.map((b) => `<rect x="${b[0]}" y="${b[1]}" width="${b[2]}" height="${b[3]}" rx="4" fill="${color}"/>`).join("")}
  </g>`;
}

// ---------- background music-free "sound wave" visual ----------
function waveRows(t, w, h, color, phase = 0, top = 0) {
  // three rows of horizontal bars that "pulse" — evokes audio, not music
  let out = "";
  const rows = 3;
  for (let r = 0; r < rows; r++) {
    const y = top + h * (0.5 + (r - 1) * 0.22);
    const n = 22;
    for (let i = 0; i < n; i++) {
      const x = w * (0.12 + (i / (n - 1)) * 0.76);
      const amp =
        0.35 +
        0.65 *
          Math.abs(
            Math.sin(i * 0.5 + t * 2.2 + r + phase) *
              Math.cos(i * 0.21 - t * 1.3 + phase)
          );
      const bh = 6 + amp * 34;
      out += `<rect x="${x.toFixed(1)}" y="${(y - bh / 2).toFixed(1)}" width="7" height="${bh.toFixed(1)}" rx="3.5" fill="${color}"/>`;
    }
  }
  return out;
}

const scenes = {
  // Scene A: intro — mark draws in, name appears
  intro(t, L) {
    const W = 1280, H = 720;
    const pop = smooth(t / 0.8);
    const nameIn = win(t, 0.5, 3.6);
    return `
      <rect width="${W}" height="${H}" fill="${INK}"/>
      <g opacity="${pop}">${mark(W / 2, H / 2 - 40, 1.6 * (0.6 + 0.4 * pop), MINT)}</g>
      <text x="${W / 2}" y="${H / 2 + 90}" font-family="Tajawal" font-size="86" font-weight="700"
        fill="${PAPER}" text-anchor="middle" opacity="${nameIn}">${L.brand}</text>
      <text x="${W / 2}" y="${H / 2 + 150}" font-family="Tajawal" font-size="30"
        fill="${MINT}" text-anchor="middle" opacity="${nameIn}">${L.tagline}</text>`;
  },

  // Scene B: problem — sound wave with music, "video + music"
  problem(t, L) {
    const W = 1280, H = 720;
    const a = win(t, 0, 4);
    return `
      <rect width="${W}" height="${H}" fill="${PAPER}"/>
      <text x="${W / 2}" y="150" font-family="Tajawal" font-size="52" font-weight="700"
        fill="${INK}" text-anchor="middle" opacity="${a}">${L.problemTitle}</text>
      <text x="${W / 2}" y="210" font-family="Tajawal" font-size="28"
        fill="${INK}" text-anchor="middle" opacity="${a * 0.8}">${L.problemSub}</text>
      <g opacity="${a}">${waveRows(t, W, 360, MINT_DEEP, 0, 300)}</g>`;
  },

  // Scene C: how — three steps
  steps(t, L) {
    const W = 1280, H = 720;
    const words = L.steps; // array of 3
    let g = `<rect width="${W}" height="${H}" fill="${INK}"/>`;
    const now = Math.floor(t / 1.6); // which step
    for (let i = 0; i < 3; i++) {
      const x = W * (0.18 + i * 0.32);
      const active = i === now;
      const col = active ? MINT : "rgba(243,236,221,0.3)";
      g += `<circle cx="${x}" cy="320" r="54" fill="none" stroke="${col}" stroke-width="4"/>`;
      g += `<text x="${x}" y="340" font-family="Tajawal" font-size="44" font-weight="700" fill="${col}" text-anchor="middle">${i + 1}</text>`;
      const o = win(t, i * 1.6, i * 1.6 + 1.6, 0.4);
      const lines = words[i].split("\n");
      lines.forEach((ln, k) => {
        g += `<text x="${x}" y="${430 + k * 44}" font-family="Tajawal" font-size="26" fill="${PAPER}" text-anchor="middle" opacity="${o}">${esc(ln)}</text>`;
      });
    }
    return g;
  },

  // Scene D: result — muted wave + "voice only"
  result(t, L) {
    const W = 1280, H = 720;
    const a = win(t, 0, 4);
    return `
      <rect width="${W}" height="${H}" fill="${PAPER}"/>
      <text x="${W / 2}" y="150" font-family="Tajawal" font-size="52" font-weight="700"
        fill="${INK}" text-anchor="middle" opacity="${a}">${L.resultTitle}</text>
      <g opacity="${a}">${waveRows(t, W, 360, MINT_DEEP, 1.7, 300)}</g>`;
  },

  // Scene E: out — CTA
  outro(t, L) {
    const W = 1280, H = 720;
    const a = win(t, 0, 4);
    return `
      <rect width="${W}" height="${H}" fill="${INK}"/>
      <g opacity="${a}">${mark(W / 2, 250, 1.3, MINT)}</g>
      <text x="${W / 2}" y="380" font-family="Tajawal" font-size="58" font-weight="700"
        fill="${PAPER}" text-anchor="middle" opacity="${a}">${L.cta}</text>
      <text x="${W / 2}" y="450" font-family="Tajawal" font-size="30"
        fill="${MINT}" text-anchor="middle" opacity="${a}">${L.ctaSub}</text>
      <text x="${W / 2}" y="530" font-family="Tajawal" font-size="24"
        fill="rgba(243,236,221,0.65)" text-anchor="middle" opacity="${a}">${L.ctaFoot}</text>`;
  },
};

// timeline: [sceneName, duration]
const TIMELINE = [
  ["intro", 4],
  ["problem", 4],
  ["steps", 5],
  ["result", 4],
  ["outro", 4],
];

const COPY = {
  ar: {
    brand: "صافي",
    tagline: "أزل الموسيقى… على جهازك وحده",
    problemTitle: "الفيديو مليء بالموسيقى",
    problemSub: "تريد المعلومة، لا الألحان",
    steps: ["يقرأ صوت الفيديو", "يفصل الغناء\nعن الموسيقى", "يشغّل الصوت\nالنقي فورًا"],
    resultTitle: "النتيجة: الغناء وحده",
    cta: "حمّل صافي مجانًا",
    ctaSub: "كروم · فايرفوكس · أندرويد",
    ctaFoot: "صدقة جارية — بلا سيرفر، بلا تتبّع",
  },
  en: {
    brand: "Safi",
    tagline: "Strip the music — on your device alone",
    problemTitle: "The video is full of music",
    problemSub: "You want the message, not the melodies",
    steps: ["Reads the\nvideo audio", "Separates voice\nfrom music", "Plays clean\naudio instantly"],
    resultTitle: "Result: the voice alone",
    cta: "Download Safi free",
    ctaSub: "Chrome · Firefox · Android",
    ctaFoot: "Sadaqah jariyah — no server, no tracking",
  },
};

const W = 1280, H = 720;

function svgFor(lang, tGlobal) {
  const L = COPY[lang];
  // find scene
  let acc = 0;
  let idx = 0;
  for (let i = 0; i < TIMELINE.length; i++) {
    if (tGlobal < acc + TIMELINE[i][1]) { idx = i; break; }
    acc += TIMELINE[i][1];
    idx = Math.min(i + 1, TIMELINE.length - 1);
  }
  const tLocal = tGlobal - acc;
  const [name] = TIMELINE[idx];
  const body = scenes[name](tLocal, L);
  const dir = "rtl"; // both use centred text so direction is neutral
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" direction="${dir}">
    <defs><clipPath id="c"><rect width="${W}" height="${H}" rx="0"/></clipPath></defs>
    <g clip-path="url(#c)">${body}</g>
  </svg>`;
}

function renderFrames(lang, totalDur) {
  const dir = path.join(TMP, lang);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const n = Math.round(totalDur * FPS);
  for (let i = 0; i < n; i++) {
    const t = i / FPS;
    const svg = svgFor(lang, t);
    const r = new Resvg(svg, {
      fitTo: { mode: "width", value: W },
      font: { fontFiles: FONT, loadSystemFonts: false },
    });
    const png = r.render().asPng();
    fs.writeFileSync(path.join(dir, `f${String(i).padStart(4, "0")}.png`), png);
  }
  return { dir, n };
}

function encode(lang) {
  const totalDur = TIMELINE.reduce((s, x) => s + x[1], 0);
  process.stdout.write(`rendering ${lang} (${totalDur}s @ ${FPS}fps)…\n`);
  const { dir } = renderFrames(lang, totalDur);
  const outFile = path.join(OUT, `safi-promo-${lang}.mp4`);
  const args = [
    "-y", "-hide_banner", "-loglevel", "error",
    "-framerate", String(FPS),
    "-i", path.join(dir, "f%04d.png"),
    "-vf", "format=yuv420p",
    "-c:v", "libx264", "-preset", "medium", "-crf", "20",
    "-movflags", "+faststart",
    "-an",
    outFile,
  ];
  const r = spawnSync(FFMPEG, args, { stdio: "inherit" });
  if (r.status !== 0) throw new Error("ffmpeg failed for " + lang);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log("  ->", path.relative(ROOT, outFile), Math.round(fs.statSync(outFile).size / 1024), "KB");
}

fs.mkdirSync(OUT, { recursive: true });
const which = process.argv[2];
const langs = which ? [which] : ["ar", "en"];
for (const l of langs) encode(l);
fs.rmSync(TMP, { recursive: true, force: true });
console.log("done", langs.join(","));
