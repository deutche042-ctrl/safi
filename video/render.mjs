// Render the Safi promo in headless Chrome (same engine Remotion uses) by
// stepping animation time and screenshotting each frame, then encode with
// ffmpeg. Remotion itself cannot run on this machine (its compositor needs
// glibc >= 2.35; this box has 2.34), so this is the equivalent path.
import puppeteer from "/vercel/sandbox/tests/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = "/vercel/sandbox";
const CHROME = "/home/vercel-sandbox/.agent-browser/browsers/chrome-158.0.8127.88/chrome";
const FPS = 24;
const TOTAL = 21; // seconds
const OUT = path.join(ROOT, "videos");

const COPY = {
  ar: {
    brand: "صافي",
    tagline: "أزل الموسيقى… على جهازك وحده",
    headline: ["الفيديو مليء", "بالموسيقى"],
    sub: "تريد المعلومة، لا الألحان",
    productCaption: "زر صافي داخل المشغّل",
    steps: [
      { n: "١", title: "يقرأ الصوت", body: "من مشغّل الفيديو" },
      { n: "٢", title: "يفصل الغناء", body: "عن الموسيقى" },
      { n: "٣", title: "يشغّل النقي", body: "فورًا" },
    ],
    resultTitle: "النتيجة",
    resultSub: "الغناء وحده، بلا موسيقى",
    privacy: ["بلا سيرفر", "بلا حساب", "بلا تتبّع"],
    cta: "حمّل صافي مجانًا",
    ctaSub: "كروم · فايرفوكس · أندرويد",
    ctaFoot: "صدقة جارية",
  },
  en: {
    brand: "Safi",
    tagline: "Strip the music — on your device alone",
    headline: ["The video is full", "of music"],
    sub: "You want the message, not the melodies",
    productCaption: "The Safi button, inside the player",
    steps: [
      { n: "1", title: "Reads the audio", body: "from the player" },
      { n: "2", title: "Separates the voice", body: "from the music" },
      { n: "3", title: "Plays clean audio", body: "instantly" },
    ],
    resultTitle: "The result",
    resultSub: "the voice alone, no music",
    privacy: ["No server", "No account", "No tracking"],
    cta: "Download Safi free",
    ctaSub: "Chrome · Firefox · Android",
    ctaFoot: "Sadaqah jariyah",
  },
};

const IMAGES = {
  player: "file://" + path.join(ROOT, "site/assets/product-player.png"),
  phone: "file://" + path.join(ROOT, "site/assets/product-phone.png"),
};

const W = 1280, H = 720;

async function renderOne(browser, lang, width, height, outName) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  await page.goto("file://" + path.join(ROOT, "video/animation.html"), { waitUntil: "load" });
  await page.waitForFunction("window.__ready === true || window.__setup !== undefined", { timeout: 20000 });
  await page.evaluate((copy, imgs) => window.__setup(copy, imgs), COPY[lang], IMAGES);
  // set stage size + font direction
  await page.evaluate((w, h, l) => {
    document.getElementById("stage").style.width = w + "px";
    document.getElementById("stage").style.height = h + "px";
    document.body.style.width = w + "px";
    document.body.style.height = h + "px";
    document.documentElement.lang = l;
    document.documentElement.dir = l === "ar" ? "rtl" : "ltr";
    // scale the 1280x720 stage to fit width/height
    const s = Math.min(w / 1280, h / 720);
    document.getElementById("stage").style.transform = `scale(${s})`;
    document.getElementById("stage").style.transformOrigin = "top left";
  }, width, height, lang);

  const framesDir = path.join(OUT, ".frames-" + lang + "-" + width);
  fs.rmSync(framesDir, { recursive: true, force: true });
  fs.mkdirSync(framesDir, { recursive: true });

  const n = TOTAL * FPS;
  for (let i = 0; i < n; i++) {
    const t = i / FPS;
    await page.evaluate((tt) => window.__renderAt(tt), t);
    // give layout/paint a tick
    await page.screenshot({ path: path.join(framesDir, `f${String(i).padStart(4, "0")}.png`) });
  }
  await page.close();

  const outFile = path.join(OUT, outName);
  const args = [
    "-y", "-hide_banner", "-loglevel", "error",
    "-framerate", String(FPS), "-i", path.join(framesDir, "f%04d.png"),
    "-vf", "format=yuv420p",
    "-c:v", "libx264", "-preset", "medium", "-crf", "19",
    "-movflags", "+faststart", "-an", outFile,
  ];
  const r = spawnSync(path.join(ROOT, ".tools/ffmpeg"), args, { stdio: "inherit" });
  if (r.status !== 0) throw new Error("ffmpeg failed: " + outName);
  fs.rmSync(framesDir, { recursive: true, force: true });
  console.log("  ->", outName, Math.round(fs.statSync(outFile).size / 1024), "KB");
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--force-color-profile=srgb", "--hide-scrollbars"],
});

fs.mkdirSync(OUT, { recursive: true });
await renderOne(browser, "ar", 1280, 720, "safi-promo-ar.mp4");
await renderOne(browser, "en", 1280, 720, "safi-promo-en.mp4");
await renderOne(browser, "ar", 1080, 1080, "safi-promo-ar-square.mp4");
await renderOne(browser, "en", 1080, 1080, "safi-promo-en-square.mp4");
await browser.close();
console.log("done");
