# Permissions, and why each one exists

Safi asks for the least the browser allows for what it does. The whole list,
from `extension/manifest.json`:

| Permission | Why it is needed | What it cannot do |
| --- | --- | --- |
| `storage` | Holds the user's own settings — `autoStart` and `consented` in `chrome.storage.sync`, the hidden frame's token in `chrome.storage.local`, and the "Back to the video" tab/frame IDs in `chrome.storage.session` (cleared when the browser session ends). | It holds two booleans, a random token and short-lived tab IDs. No browsing history, no page content, no audio, no personal identifiers. |
| Content scripts on `https://www.youtube.com/*`, `https://m.youtube.com/*`, `https://www.youtube-nocookie.com/*` | Safi works by removing music from YouTube videos, so it must run in those pages: capture the audio the player appends, draw one control, and drive playback. | It has no access to any other origin unless the user opts in (below). A page on any other site is untouched by default. |
| `scripting` | Lets the background **register the same content scripts** for an optional site *after* the user grants it (see below). It never injects code into a page the user has not granted. | It cannot read or change a page without the matching host permission for that origin. |
| `optional_host_permissions` (11 patterns: Facebook, Instagram, TikTok, X/Twitter, Vimeo, Dailymotion) | Declares the origins Safi *may* run on **if and only if** the user turns that site on in the popup. Choosing one calls `chrome.permissions.request` for that origin only, then registers the scripts for it. | These are optional: a fresh install grants none of them. Without a grant the extension cannot touch those sites at all. See `docs/MULTI-SITE.md`. |

That is the complete list. There is **no** `tabs`, `webRequest`, `downloads`,
`activeTab`, `identity`, `cookies`, `offscreen`, `clipboardWrite`,
`unlimitedStorage`, and no permission to talk to a remote server.

## What each stored value is

| Key | Area | What it is |
| --- | --- | --- |
| `autoStart` | `sync` | Whether music is removed from every video by default. |
| `consented` | `sync` | Whether the user chose **Turn on Safi** (`settings.js`). Until true, capture keeps only format headers. |
| `engineToken` | `local` | A random UUID (made once, in `background.js`) that page scripts cannot read, used to open the hidden frame. |
| `videoTab` | `session` | Tab, frame and document IDs so **Back to the video** can return to the video that asked for consent; removed on return. |

`sync` values are the user's own setting; if the browser syncs extension
settings, those two booleans may travel between the user's signed-in devices.
Nothing else does.

## Broader site support (experimental, opt-in)

Broader sites use `optional_host_permissions` at the user's explicit opt-in, as
the project brief allows — and never `<all_urls>`, and never `host_permissions`.
A fresh install requests **none** of them; the popup lists the six sites with a
**Turn on** button, and turning one on grants that origin only. Turning it off
removes the grant and unregisters the scripts.

These sites are **experimental and not verified on the live sites** in this
project. Audio is read either from a `MediaSource` (the path YouTube uses) or,
for a player that hands the `<video>` a plain file, by fetching that file inside
the site's own granted origin (`progressive.js`). The file's server must allow a
cross-origin read; where it does not, Safi says so and steps aside. See
`docs/MULTI-SITE.md` for the honest limits.

## Why no `downloads` even though audio is processed

Safi never writes audio anywhere. Captured audio lives in bounded in-memory
buffers (`capture.js` keeps at most 16 MiB per stream and 48 MiB per page;
`tab-worker.js` keeps at most 64 MiB per video) and is dropped as playback
moves past it. There is no code path that encodes, writes, records or exports a
media file, and no `downloads` permission to write one with. This is also why
the extension cannot be used as a ripper.

## `wasm-unsafe-eval` in the CSP

`content_security_policy.extension_pages` allows `wasm-unsafe-eval` because the
separation model runs on ONNX Runtime Web's WebAssembly build, loaded from
`extension/vendor/` inside the package. It does **not** allow `unsafe-eval`: no
string is ever evaluated as JavaScript, and no code is fetched at runtime — the
model (`extension/model/spleeter-2stems.onnx`) and the runtime ship in the zip.

## Web accessible resources

`separator.html` is listed as a web accessible resource so the content script
can create the hidden frame on a YouTube page. The frame accepts exactly one
connection, and only with the random token above, which page scripts cannot
read. It is not a general message channel to the extension.

## Verifying this yourself

```sh
python3 -c 'import json; print(json.load(open("extension/manifest.json"))["permissions"])'
python3 -c 'import json; print(json.load(open("extension/manifest.json")).get("host_permissions"))'
grep -rn "fetch(\|XMLHttpRequest\|WebSocket\|sendBeacon" extension/*.js
```

The first line prints `['storage', 'scripting']`. The second prints `None`. The third finds
nothing that targets a remote host: the only loads are `chrome.*` API calls and
`new URL(..., import.meta.url)` paths inside the package.
