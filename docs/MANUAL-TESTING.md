# Manual test checklist (for trying Safi yourself)

This is the checklist to run by hand after loading the unpacked extension. It
takes about ten minutes. The automated suites (`tests/`) already cover the
mechanics; this checks the thing a script cannot: how it feels on real YouTube.

Everything here is "verify it yourself." Nothing in this file is a claim that
has already been measured on your machine.

## 0. Load the extension

**Chromium**

1. `chrome://extensions` → enable **Developer mode**.
2. **Load unpacked** → pick the unzipped `safi-0.1.0` folder (the one with
   `manifest.json` at its root).
3. Confirm the toolbar shows the Safi aperture icon, not a generic puzzle piece.

**Firefox** (desktop)

1. `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on**.
2. Pick `manifest.json` inside the unzipped `safi-0.1.0-firefox` folder.

If the Firefox manifest declares `strict_min_version` above your Firefox
version, the add-on will refuse to load. That floor is inherited from upstream;
if it blocks you, that is a real finding — note your `about:support` version.

## 1. First run

- [ ] Open any YouTube watch page. The first-run page should say **Turn on
      Safi** (تفعيل «صافي» if your browser is Arabic).
- [ ] Before consenting, confirm **no audio is processed**: the video plays but
      the Safi button shows the "off" state.
- [ ] Click **Turn on Safi**. The page should close and the video should start
      being processed.

## 2. The core promise

- [ ] On a video with background music over speech, the music should become
      **noticeably quieter**, not gone. Voices should stay intelligible.
- [ ] Toggle the Safi button off → original audio returns within a moment.
- [ ] Toggle it on again → separation resumes from the current position, not
      from the start.
- [ ] Seek (scrub) while Safi is on → playback should pause briefly and resume
      in sync. It must **never** play separated audio that is out of step with
      the picture.

## 3. Controls and states

- [ ] On a normal video, the Safi button sits in YouTube's own control bar.
- [ ] On a Short, it sits in the Short's button row.
- [ ] On an embedded player, it appears in the embed's top row.
- [ ] Fullscreen → the button is still reachable and still works.
- [ ] Pause and play → Safi respects **your** pause; it does not fight you.

## 4. Failure handling (the important part)

- [ ] On a video whose audio Safi cannot read at all (DRM, an unreadable
      format), it should **leave the video alone**: the original sound keeps
      playing, no dialog is forced over it, and Safi's button shows the error
      dot with the reason in its tooltip. It must never leave you with silence
      and no explanation.
- [ ] Try a video you know is DRM-protected (e.g. a paid movie). Safi should
      detect it and say it will not touch it — **not** attempt to process it.
- [ ] Change playback speed to 1.5× and 0.5× → the audio should stay at the
      correct pitch (time-stretch), not chipmunked.

## 5. Settings

- [ ] Open the popup. Both defaults should be explained, in your language.
- [ ] Turn **remove music automatically** off → new videos start unprocessed
      until you click the button.
- [ ] Reload the page → the setting persists.
- [ ] Open a second YouTube tab → the setting applies there too.

## 6. Privacy claims you can check

- [ ] Open DevTools → **Network**, filter to *Fetch/XHR*, and play a video with
      Safi on. There should be **no requests to any host other than YouTube**.
      No analytics, no model download, nothing.
- [ ] In `chrome://extensions`, open Safi's details. The permission list should
      be just **storage** — no "read and change all your data on websites".

## 7. Where it will not work (expected)

- [ ] Any site that is not YouTube → Safi does nothing. It is not installed
      there and has no permission to be.
- [ ] Live streams → may fail to capture. If it does, it should say so.
- [ ] Videos where the music is the main content (music videos) → separation
      will sound wrong, because there is little voice to keep. This is a limit
      of the approach, not a bug.

## Reporting

If something fails, note: browser + version, the video URL, what you expected,
what happened, and any message Safi showed. The messages are the fastest way to
find the cause — they map to a reason in `extension/failures.js`.
