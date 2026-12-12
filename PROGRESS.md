# PROGRESS

Project: **Safi (صافي)** — a rebranded, locally-built release of the MIT
extension [Musicless](https://github.com/ieasybooks/musicless) by
الكتب المُيسّرة.

**Status: rebrand complete and packaged locally. Nothing was pushed to GitHub.**

All work was done on this machine, as instructed. The upstream git history is
preserved on `main`; there is no `origin` remote and no commit was made.

---

## Done

| Item | Result | Evidence |
|---|---|---|
| Upstream imported with full history | 511 commits, HEAD `8c66d98` | `git log --oneline -1`; pre-import commit kept as tag `pre-upstream-import` |
| Model reproduced bit-for-bit | `sha256 3dc5eaf7…` matches the pin | `tools/dependencies.json` + `sha256sum extension/model/spleeter-2stems.onnx` |
| ONNX Runtime 1.30.0 fetched | 3 files match their pins | `extension/vendor/` |
| Content script builds | `extension/content.bundle.js` | `npm run build` |
| Unit tests | **181 pass, 0 fail, 2 skipped** (183 total) | `node --test tests/unit/*.test.mjs` |
| Browser interface tests | **20 of 20 pass** in real Chrome 158 | `cd tests && node interface.mjs` |
| Rename Musicless → Safi | done in code, locales, docs, packaging | `grep -ri musicless` shows only attribution/licence references |
| Safari/WebKit removed | code paths, tests, packaging mode, Xcode tree | `git status` deletions |
| Landing website removed | `landing/` and its CI jobs | same |
| New brand | aperture mark, icons, en/ar lockups | `tools/brand.mjs`, `tools/wordmark.py` |
| Privacy + help offline | `extension/privacy.html`, `extension/help.html` | no network needed |
| Packages | `dist/safi-0.1.0.zip`, `-firefox.zip`, `SHA256SUMS` | reproducible: two consecutive builds give the same hashes |
| Docs | README (en/ar), CREDITS, PERMISSIONS, testing, release, translations, MANUAL-TESTING | links verified to resolve |
| Marketing pack | 8 images (en/ar) in `marketing/out/` + copy in `marketing/copy-{en,ar}.md` | `node tools/marketing.mjs`; no ratings, counts or testimonials |
| Product website | Premium AR/EN + RTL site in `site/` (hero, showcase, A/B demo, promo video, how, features, proof, download, donate, FAQ) | served locally on :4321; screenshots + DOM checks |
| Promo videos | 4 silent, music-free videos (16:9 + 1:1, AR + EN, 21 s each) | `videos/*.mp4` via headless-Chrome frame capture → ffmpeg; frames visually checked |
| Android app | Native on-device app, signed APK + source | `android/`; `:app:assembleRelease`; see Android section below |
| Everything bundle | `dist/safi-everything-0.1.0.zip` (extension ×2, APK, site, videos, marketing, source) | `scripts/bundle.sh`; `SHA256SUMS` verified (48 entries) |

### Package hashes (final build)

```
c316fe80027d79c9dfd452e1bba640b249730b8b04f5425d24c5a322c0baa0b5  safi-0.1.0.zip
217b558c53509309e174eee5c8bee4d6e32bc02d027bc60a806675cbc344eb2b  safi-0.1.0-firefox.zip
94d2ddbfd447e9c46f8d8b690f352be84b661d869b9911b4a9a0ce37de741a1a  safi-android-0.1.0.apk
```

68 files each for the browser packages, ~38.4 MiB compressed. The everything
bundle is ~289 MiB / 50 files.

---

## Website motion layer (new)

`site/motion.css` and `site/motion.js` sit on top of the existing design (both
additive; the page still reads with JavaScript off):

- animated aurora + light beams in the hero, film grain, reading-progress bar
- staggered section reveals, pointer spotlight on cards, 3D tilt on the hero art,
  magnetic buttons, marquee trust strip, header that hides on scroll down
- language switch runs as a View Transition; the marquee copies are rebuilt when
  the language changes so the two halves never drift apart
- everything is disabled under `prefers-reduced-motion`

Verified: `node --check` on both files, `csstree-validator` on the CSS, an HTML
tag-balance check, and a jsdom smoke run of `app.js` + `motion.js` (zero runtime
errors; 64 wave bars, strip copies in sync after a language switch, ARIA state
tracks play/tab changes). Not verified: pixels in a real browser — no Chrome
binary in this sandbox.

Fixed while doing it (`site/app.js`): the A/B switch dropped the playback
position (a seek before metadata loads was ignored by some browsers), `play()`
rejections were unhandled, the play button and the A/B tabs had no ARIA state,
the seek bar was mouse-only, the count-up ignored reduced motion, and the demo
images had no intrinsic size (layout shift).

## Publishing (new)

- `.github/workflows/release-all.yml` builds the Chrome and Firefox zips, the
  signed APK, both source archives, the videos, the everything bundle and
  `SHA256SUMS`, then attaches them to one GitHub Release.
- `.github/workflows/pages.yml` publishes `site/` to GitHub Pages.
  `scripts/pages.mjs` points every download link at the matching Release asset,
  because the binaries are not in the repository.
- `.gitignore` now excludes build outputs (the working tree went from 1.4 GB of
  would-be commits to 7 MB).

Open: the repository push needs a token with `contents: write` (and `workflows:
write` for `.github/workflows`).

---

## NOT VERIFIED / KNOWN LIMITS

- **No Firefox run.** The Firefox zip builds and its manifest is validated by a
  unit test, but no Firefox binary existed here, so `local.mjs` / `interface.mjs`
  were not run under Firefox. Firefox's manifest declares
  `strict_min_version 153.0`.
- **No live-YouTube run.** `youtube.mjs`, `controls.mjs` and the real-clip
  (`vlog`) media set need live YouTube and a real video; not run here. Only the
  synthetic media set and `interface.mjs` were exercised.
- **No speed benchmark.** One local reference separation (40 s synthetic mix,
  RTF ≈ 0.06) is not a benchmark and is not claimed as one anywhere.
- **Safari / iOS not supported** — removed from this tree.
- **Feed failure loop fixed.** A permanent capture failure (`source`/
  `codec`/`protected`) is now passive: the video keeps its own sound, is not
  paused, and shows no dialog; later videos on that page are left off
  (`pageUnavailable`). This stops Facebook Reels from auto-scrolling on
  repeated failures. `uncaptured` still fails closed (held), as tested.
- **Plain-file players (Facebook's) are now read, not refused.** Facebook sends
  most video as one progressive MP4 on a CDN that allows cross-origin reads
  (verified: `Access-Control-Allow-Origin: *`), so `progressive.js` fetches the
  file in `Range` requests and hands it to the separator, which cuts out the
  audio samples named in the file's moov box (`mp4-samples.js`, shared with
  `demux.js`) and skips the video bytes. It reads 20 s past the playhead, reads
  again from the playhead after a seek, and keeps the old visible failure where
  a file's server refuses a cross-origin read or keeps its header last. Verified
  locally on the test file: session **on**, 0 ms sync against the suite's
  Spleeter reference, no dropouts or gaps, and a seek back to normal after
  22 s. Not verified on the live sites.
- **Off-YouTube MSE verified locally (not on live sites).** Loading the shipped
  content scripts on a plain non-YouTube player: a main-thread Media Source
  page turns the session **on** (capture works off YouTube); an in-worker Media
  Source shows the visible recovery message. Enabling a site now injects the
  scripts into already-open tabs (`injectIntoOpenTabs`), so no manual reload is
  needed.
- **Firefox install fixed.** `strict_min_version` was `153.0` (a future
  version that blocks installation); now `128.0`.
- **Broader sites are experimental and unverified.** `optional_host_permissions`
  for Facebook/Instagram/TikTok/X/Vimeo/Dailymotion are declared and the popup
  offers opt-in, but no live-site run was possible here. YouTube is the only
  tested target.
- **Not committed.** Per instruction nothing was committed or pushed, so
  `git status` still shows the full change set as working-tree modifications.

---

## Reproduce

```bash
./setup.sh --dev                                  # model + runtime + test tools
npm run build
node --test tests/unit/*.test.mjs                 # 181 pass
( cd tests && CHROME=<path> node interface.mjs )   # 20/20
./scripts/package.sh                              # writes dist/
( cd dist && sha256sum -c SHA256SUMS )
```

## Android app — status

Built under `android/` (native, on-device, file in → cleaned file out).

**VERIFIED**
- `Grid`/`Dsp`/windowing port matches `tests/reference.py` on the JVM:
  magnitude max|err| `7.6e-6`, masked ISTFT identical in float32, full
  5-window crossfade **SNR 141 dB** (a real overwrite-vs-overlap-add bug was
  caught here and fixed), ONNX mask from the shipped model **exact** (0 error).
- APK builds (`:app:assembleRelease` and `:app:assembleDebug`), is signed,
  bundles `arm64-v8a` + `armeabi-v7a`, model sha256 `3dc5eaf7…` matches, and the
  manifest declares only `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_DATA_SYNC`,
  `POST_NOTIFICATIONS` (no network, no storage).
- Download round-trips (`curl` byte-identical, `apksigner verify` passes).

**NOT VERIFIED**
- Never run on a real device or emulator: this sandbox has no KVM and no ARM
  host, so runtime behaviour (decode, service, playback) is untested.

**LIVE MODE (new)**
- `LiveService.java`: Android 10+ `MediaProjection` + `AudioPlaybackCapture` copies
  the phone's own audio, runs the model in buffered blocks (~5 s window), and
  plays the cleaned audio on the accessibility stream while a floating bubble
  says it is working. Media-stream volume is lowered for the session so the
  original is not heard twice.
- VERIFIED: compiles, release APK signed, declares `RECORD_AUDIO`,
  `FOREGROUND_SERVICE_MEDIA_PROJECTION`, `SYSTEM_ALERT_WINDOW`, service type
  `mediaProjection`.
- NOT VERIFIED: never run on a device here (no KVM/emulator). Capture, the
  volume trick and the bubble are untested at runtime.
- LIMITS: only capturable apps (DRM apps like Spotify/Netflix stay silent);
  ~5–6 s lag; cannot truly replace another app's output.

**KNOWN LIMITS**
- Processes files only; it does **not** strip music from other apps' live audio.
  Real-time removal is not possible with a ~12 s model window, and
  `AudioPlaybackCapture` cannot see DRM/protected or opted-out audio.
- Sideloaded self-signed APK, not on Google Play. Not a 100% guarantee of silence.

See `android/README.md` and `ENGINE.md` (porting notes / constants).
