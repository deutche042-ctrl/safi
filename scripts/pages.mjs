#!/usr/bin/env node
// Build the static site for GitHub Pages.
//
// The published site must not carry the 600 MB of binaries in site/downloads:
// those live in the GitHub Release. This copies site/ into an output folder,
// rewrites every downloads/ link to the matching release asset and drops the
// binaries. Re-run it whenever site/ changes.
//
// Usage: node scripts/pages.mjs [outDir]
//   REPO=owner/name       (default: read from the git remote, else the env)
//   VERSION=<x.y.z>       (default: extension/manifest.json)

import { cp, rm, readdir, readFile, writeFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.resolve(root, process.argv[2] || "_site");

const version = process.env.VERSION || JSON.parse(
  await readFile(path.join(root, "extension/manifest.json"), "utf8")
).version;

async function detectRepo() {
  if (process.env.REPO) return process.env.REPO;
  if (process.env.GITHUB_REPOSITORY) return process.env.GITHUB_REPOSITORY;
  try {
    const cfg = await readFile(path.join(root, ".git", "config"), "utf8");
    const m = cfg.match(/url\s*=\s*https:\/\/github\.com\/([^\s/]+\/[^\s]+?)(?:\.git)?\s*$/m);
    if (m) return m[1];
  } catch {}
  return null;
}

const repo = await detectRepo();
const base = repo
  ? `https://github.com/${repo}/releases/latest/download`
  : "downloads";

await rm(out, { recursive: true, force: true });
await cp(path.join(root, "site"), out, { recursive: true });

const downloads = path.join(out, "downloads");
if (existsSync(downloads)) {
  for (const name of await readdir(downloads)) {
    const full = path.join(downloads, name);
    const info = await stat(full);
    if (info.size > 1_000_000) await rm(full, { force: true });
  }
}

// Rewrite the download links in the HTML and the JS that ships with it.
const targets = ["index.html", "app.js", "motion.js", "updates.json", "updates.xml"];
let rewritten = 0;
for (const name of targets) {
  const file = path.join(out, name);
  if (!existsSync(file)) continue;
  const before = await readFile(file, "utf8");
  const after = before.replace(/(["'(=])(?:\.\/)?downloads\/([\w.\-]+)/g, (all, lead, asset) => {
    // SHA256SUMS and other small text files stay local: they are tiny.
    if (!/\.(zip|apk|xpi|crx)$/i.test(asset)) return all;
    rewritten += Number(all !== `${lead}${base}/${asset}`);
    return `${lead}${base}/${asset}`;
  });
  if (after !== before) await writeFile(file, after);
}

await writeFile(
  path.join(out, ".nojekyll"),
  ""
);

// Everything the page loads must really be there. .gitignore used to drop
// site/audio/*.mp3, and the published demo player was silently dead; this check
// is what catches that class of mistake before it ships.
const missing = [];
for (const name of ["index.html", "app.js", "motion.js", "styles.css", "motion.css"]) {
  const file = path.join(out, name);
  if (!existsSync(file)) continue;
  const text = await readFile(file, "utf8");
  const refs = [
    ...text.matchAll(/(?:src|href)="(?!https?:|data:|#|mailto:)([^"]+)"/g),
    ...text.matchAll(/["']((?:assets|audio|videos)\/[^"']+)["']/g),
  ].map((m) => m[1]);
  for (const ref of new Set(refs)) {
    if (ref.startsWith(base) || ref.includes("${")) continue;
    if (!existsSync(path.join(out, ref))) missing.push(`${name} -> ${ref}`);
  }
}
if (missing.length) {
  console.error("pages: missing files the page asks for:");
  for (const m of missing) console.error("  " + m);
  process.exit(1);
}

const kept = existsSync(downloads) ? (await readdir(downloads)).length : 0;
console.log(`pages: wrote ${path.relative(root, out)} (version ${version})`);
console.log(`pages: release base ${base}`);
console.log(`pages: ${rewritten} download link(s) pointed at the release, ${kept} small file(s) kept locally`);
if (!repo) console.log("pages: WARNING no repository detected — download links are relative");
