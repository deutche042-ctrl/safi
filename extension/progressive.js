// A video the site plays as a plain file (https://…/clip.mp4 rather than
// through a Media Source). Media Source never sees such a file, so its sound
// is read by fetching the file itself and handing the bytes to the separation
// worker (tab-worker.js), which cuts out the audio samples and skips the rest.
//
// The file is read in order, only as far past the playhead as the audio needed
// ahead of it (AHEAD_SECONDS), and again from the playhead after a seek: the
// bytes a player needs are the bytes a viewer would download anyway.
//
// The audio samples' places come from the file's own moov box (mp4-samples.js),
// read from the first bytes received. A file whose header comes after its
// media data (a fragmented file) is not read here: it is what a Media Source
// player sends, and media.js captures that instead.

import { fileIndex } from "./mp4-samples.js";

const AHEAD_SECONDS = 20; // kept downloaded past the playhead
const BEHIND_SECONDS = 5; // re-read this far behind it (a chunk starts before)
const HEADER_LIMIT = 8 * 2 ** 20; // a header this far in is not a plain file's
const RESTART_MS = 2000; // a seek is followed at most this often

const join = (parts) => {
  const bytes = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let at = 0;
  for (const part of parts) {
    bytes.set(part, at);
    at += part.length;
  }
  return bytes;
};

export class ProgressiveSource {
  constructor(url, { post, onFail }) {
    this.url = url;
    this.post = post; // (entry) => void, the engine's entries for this session
    this.onFail = onFail ?? (() => {});
    this.workerId = null;
    this.index = null; // { samples: [{offset, size, time, duration}] }
    this.stopped = true;
    this.failed = false;
    this.header = []; // the first bytes, until the moov box is complete
    this.from = 0; // media time the download starts at
    this.to = 0; // media time downloaded up to
    this.offset = 0; // file offset of the next byte to arrive
    this.goal = 0; // media time to download up to
    this.reader = null;
    this.controller = null;
    this.waiting = null; // resolved when more is wanted
    this.restarted = 0;
  }

  start(workerId, time = 0) {
    this.workerId = workerId;
    this.stopped = false;
    this.failed = false;
    this.post({ kind: "buffer", bufferId: 1, mime: "video/mp4" });
    this.read(Math.max(0, time - BEHIND_SECONDS), time);
  }

  stop() {
    this.stopped = true;
    this.wake();
    this.close();
  }

  // Called every tick by the session: keep the download ahead of the playhead,
  // and read the file again from there when the playhead leaves what it has.
  cover(time) {
    if (this.stopped || this.failed) return;
    this.goal = time + AHEAD_SECONDS;
    if (this.index && (time < this.from - 1 || time > this.to + 1)) {
      if (performance.now() - this.restarted > RESTART_MS) this.read(Math.max(0, time - BEHIND_SECONDS), time);
    }
    this.wake();
  }

  wake() {
    const waiting = this.waiting;
    this.waiting = null;
    waiting?.();
  }

  close() {
    this.controller?.abort();
    this.controller = null;
    this.reader = null;
  }

  fail(detail) {
    if (this.failed || this.stopped) return;
    this.failed = true;
    this.stop();
    this.onFail(detail);
  }

  // Read the file from `from` (media time) on, for a playhead at `time`.
  read(from, time) {
    this.close();
    this.restarted = performance.now();
    this.from = from;
    this.to = from;
    this.goal = time + AHEAD_SECONDS;
    this.offset = this.index ? this.byteAt(from) : 0;
    this.run().catch((error) => this.fail(error?.message ?? "the file could not be read"));
  }

  async run() {
    const controller = new AbortController();
    this.controller = controller;
    let response;
    try {
      response = await fetch(this.url, {
        headers: this.offset > 0 ? { Range: `bytes=${this.offset}-` } : {},
        signal: controller.signal,
        credentials: "same-origin",
      });
    } catch (error) {
      if (!controller.signal.aborted) this.fail(error.message);
      return;
    }
    if (!response.ok || !response.body) {
      this.fail(`the file answered ${response.status}`);
      return;
    }
    // A server that ignores Range sends the whole file from its start.
    const range = /bytes (\d+)-/.exec(response.headers.get("content-range") ?? "");
    this.offset = range ? Number(range[1]) : 0;
    const reader = response.body.getReader();
    this.reader = reader;
    try {
      for (;;) {
        if (this.stopped) return;
        if (this.to >= this.goal) {
          await new Promise((resolve) => { this.waiting = resolve; });
          continue;
        }
        const { value, done } = await reader.read();
        if (done || this.stopped) return;
        this.take(value);
      }
    } catch (error) {
      if (!controller.signal.aborted && !this.stopped) this.fail(error.message);
    } finally {
      reader.cancel().catch(() => {});
    }
  }

  // One run of bytes from the file, at this.offset.
  take(value) {
    const bytes = value.byteOffset === 0 && value.byteLength === value.buffer.byteLength ? value : value.slice();
    const base = this.offset;
    this.offset += bytes.length;
    if (!this.index) {
      this.header.push(bytes.slice());
      this.index = fileIndex(join(this.header));
      if (this.index) this.header = []; // the samples' places are known: no need to keep these bytes
      else if (this.offset > HEADER_LIMIT) this.fail("its header comes after its media data");
      // Until then the worker holds these bytes too, and gives up on its own.
    }
    if (this.index) this.to = this.timeAt(this.offset);
    this.post({ kind: "append", bufferId: 1, bytes, offset: 0, fileOffset: base });
  }

  // Media time of the audio at a file offset (its sample's start).
  timeAt(offset) {
    const samples = this.index?.samples;
    if (!samples?.length) return 0;
    let lo = 0;
    let hi = samples.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].offset + samples[mid].size <= offset) lo = mid + 1;
      else hi = mid;
    }
    return samples[Math.min(lo, samples.length - 1)].time;
  }

  // The file offset of the first audio sample at or after a media time.
  byteAt(time) {
    const samples = this.index?.samples;
    if (!samples?.length) return 0;
    let lo = 0;
    let hi = samples.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].time + samples[mid].duration <= time) lo = mid + 1;
      else hi = mid;
    }
    return samples[Math.min(lo, samples.length - 1)].offset;
  }
}
