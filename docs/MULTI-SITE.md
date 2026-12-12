# Multi-site support (experimental)

Safi was built for YouTube. This document describes the **experimental,
opt-in** support for other sites and, just as importantly, what it can and
cannot do — so nothing here is overclaimed.

## How it works

1. A fresh install has **no** access to any site but YouTube. The manifest
   declares only `optional_host_permissions` for these origins:
   Facebook, Instagram, TikTok, X/Twitter, Vimeo, Dailymotion.
2. The popup shows a **More sites** section listing them. Pressing **Turn on**
   next to a site calls `chrome.permissions.request({ origins: [...] })` for
   **that origin only**.
3. If the user grants it, `background.js` registers the same two content-script
   groups the shipped manifest declares (`capture.js`+`intent.js` in the MAIN
   world, `content.bundle.js`+`content.css` in the isolated world) for the
   site's origins, using `chrome.scripting.registerContentScripts`.
4. **Turn off** removes the grant with `chrome.permissions.remove` and
   unregisters the scripts.

Nothing else changes: the same engine, the same on-device processing, the same
privacy properties, no new network code.

## The honest limits — read before trusting it

Capture works by hooking `MediaSource` / `SourceBuffer.appendBuffer`, which is
how YouTube's player feeds audio. That is the **only** path Safi can read:

- **Works** where the site streams through `MediaSource` (MSE). Many modern
  players do.
- **Does not work** where the player assigns a plain progressive file to
  `<video src="....mp4">`. There is no buffer to capture, and Safi shows its
  usual "couldn't capture" message. It cannot decode a raw file URL.
- **Does not work** on DRM/protected media — Safi detects it and says so; it
  never circumvents protection.
- **Blob/MSE variability**: sites that wrap MSE in workers, use unusual
  containers, or fragment in ways `demux.js` doesn't recognise will fail
  gracefully rather than produce wrong audio.

**Verification status:** the button placement and capture path are exercised by
the local test player in `tests/site/`, and the unit suite covers the manifest
and registration wiring (`tests/unit/sites.test.mjs`). They have **not** been
run against the live Facebook/TikTok/etc. players in this project. Treat this as
beta: it may work, it may not, and you should expect the failure message on some
videos. Do not read the popup's site list as a promise that each site works.

## Why not `<all_urls>`?

Because it would be a worse privacy promise for everyone to make optional,
per-site access the default. The brief requires opt-in via
`optional_host_permissions`, and that is what this is.

## Trying it safely

1. Install the extension, open the popup, turn on one site (say Vimeo).
2. Open a video there and look for the Safi control on the player.
3. If no control appears or it reports a capture failure, that video's player
   does not use MSE in a way Safi can read — that is the expected limit, not a
   bug you can fix by retrying.

## Switching a site on now reaches open tabs

Turning a site on in the popup used to leave already-open tabs unchanged until
the user reloaded them, which read as "it does not work on Facebook". `enableSite`
in `background.js` now, right after registering the content scripts for the
origin, queries the tabs that already match and injects the same scripts
(`injectIntoOpenTabs`, via `chrome.scripting.executeScript` + `insertCSS`) so the
Safi control appears on the video the user is already watching. Tabs opened
later are handled by the registered scripts as before.

## What still limits live sites

Safi reads audio one of two ways.

1. **Media Source Extensions** (`SourceBuffer.appendBuffer`): YouTube, TikTok,
   Instagram and most streaming players. Nothing is downloaded.
2. **A plain file** (`<video src="….mp4">`, no MSE, which is how Facebook's
   player sends most video): `progressive.js` fetches the file itself with
   `Range` requests and hands the bytes to the separator, which cuts out the
   audio samples named by the file's own moov box and skips the video bytes.
   It reads only a little past the playhead and reads again after a seek.

What the second path still cannot do:

- **No CORS, no read.** The file's server must allow a cross-origin read
  (`Access-Control-Allow-Origin`; Facebook's CDN sends `*`, verified). A server
  that refuses gives the same visible "Safi can't access the sound" failure.
- **Its header must come first** (a faststart file). A file that keeps its moov
  box after the media data is refused rather than downloaded whole.
- **It costs bandwidth**: the file is downloaded once by the player and once
  by Safi. Only the part around the playhead is read (20 s ahead), but a long
  video on a slow connection makes the first wait longer.
- **DRM (Widevine, PlayReady) is untouched**, as before.

## What a local run actually showed (not on the live sites)

Loaded the extension on a plain non-YouTube page (`tests/site/player.html`) with
the shipped content scripts, consent already on:

| Player shape | Result |
| --- | --- |
| Media Source, main thread (how YouTube, Facebook, Instagram, TikTok, X, Vimeo, Dailymotion play) | Safi button appears and the session turns **on** — capture works off YouTube. |
| Media Source inside a dedicated worker, attached via `srcObject` | **Fails with a visible message** ("Safi can't access the sound in this video"), as designed. |
| Plain progressive file (`<video src="…​.mp4">`) | **Separated like a Media Source video**, by fetching the file itself (`progressive.js`). Verified on the local test file: the session turns **on**, sync is 0 ms against the suite's Spleeter reference, no dropouts, and a seek reads on from there. |

So the earlier "doesn't work on other sites and shows no error" was the content
script not being on the page: enabling a site now injects it into open tabs
above, and the failure cases above do show the recovery dialog rather than
failing silently.

## Firefox for Android

`browser_specific_settings.gecko.strict_min_version` was `153.0`, a Firefox
version that does not exist yet, which stops Firefox from installing the build
at all. It is now `128.0`. Firefox for Android runs Safi's page pipeline as-is,
which is currently the only way to get the "play any site's video, hold it while
the music is removed, keep picture and sound in step" behaviour on a phone — a
native app cannot pause or seek another app's player (see below).

## Fixed: the failure message and the endless Reels scroll

Two real bugs on feeds like Facebook Reels:

- **The error repeated on every video.** Any video whose player hands over a
  plain progressive file (`<video src="…​.mp4">`, no Media Source) could never be
  read, yet Safi tried again on every new item.
- **Reels would not stop scrolling.** On failure Safi used to *pause* the video
  to wait for a choice ("fail closed"). Facebook treats a paused reel as "move
  on", so it advanced to the next reel, which failed the same way and paused
  again — an endless skip.

What changed (`session.js`, `button.js`):

- A **permanent** failure (`source` / `codec` / `protected` — the sound can
  never be read here) is now **passive**: Safi restores the video's own sound,
  does **not** pause it, and shows no blocking dialog. The video simply plays
  normally with its own audio.
- After one such video, the page is remembered as unavailable
  (`pageUnavailable`), so later videos there are **left alone** — no retry, no
  dialog, no pause.
- `uncaptured` (a Media Source that produced nothing) keeps the original
  fail-closed hold, because a single normal video should still not play music.

Verified locally on the progressive test player: after the failure the video is
**not paused** (`paused=false`, playhead advances), **no dialog** is shown, and
the next video is left `off`. This is why Facebook Reels no longer scroll.

**It then turned out Facebook's player could be read after all.** The file it
assigns to the `<video>` sits on a CDN that allows cross-origin reads
(`Access-Control-Allow-Origin: *`, checked against a public Facebook video),
so `progressive.js` can fetch it and separate its audio. The passive failure
above is still there for the cases that remain unreadable (no CORS, a header at
the end of the file, DRM), which is what keeps a feed from scrolling itself.
