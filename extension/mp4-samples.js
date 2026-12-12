// Where a plain (non-fragmented) MP4 file keeps its audio: the sample table in
// its moov box says where each audio sample's bytes are and when it plays.
//
// Streaming players hand the browser fragments instead (demux.js reads those
// from moof boxes); a site that plays a whole file leaves Media Source out of
// it, so the file itself is read with these offsets.

const MAX_SAMPLES = 2_000_000; // a sample is a few milliseconds: far past any file

export function readUint(bytes, start, end) {
  let value = 0;
  for (let i = start; i < end; i++) value = value * 256 + bytes[i];
  return value;
}

// The boxes in [start, end), each parsed only once it is complete.
export function boxes(bytes, start, end) {
  const out = [];
  let pos = start;
  while (pos + 8 <= end) {
    let size = readUint(bytes, pos, pos + 4);
    const type = String.fromCharCode(...bytes.subarray(pos + 4, pos + 8));
    let header = 8;
    if (size === 1) {
      size = readUint(bytes, pos + 8, pos + 16);
      header = 16;
    } else if (size === 0) {
      size = end - pos;
    }
    if (size < header || pos + size > end) break;
    out.push({ type, start: pos, body: pos + header, end: pos + size });
    pos += size;
  }
  return out;
}

export const child = (bytes, box, type) => boxes(bytes, box.body, box.end).find((b) => b.type === type);

const carrier = (box) => box ?? { body: 0, end: 0 };

// The samples of a track: { offset, size, time, duration }, in play order, with
// offsets into the whole file. null when the table is missing or malformed.
export function sampleTable(bytes, stbl, timescale) {
  if (!stbl || !timescale) return null;
  const stts = child(bytes, stbl, "stts");
  const stsc = child(bytes, stbl, "stsc");
  const stsz = child(bytes, stbl, "stsz");
  const stco = child(bytes, stbl, "stco") ?? child(bytes, stbl, "co64");
  if (!stts || !stsc || !stsz || !stco) return null;
  const count = readUint(bytes, stsz.body + 8, stsz.body + 12);
  if (!count || count > MAX_SAMPLES) return null;
  const chunks = readUint(bytes, stco.body + 4, stco.body + 8);
  if (chunks > MAX_SAMPLES) return null;

  const sizes = new Uint32Array(count);
  const uniform = readUint(bytes, stsz.body + 4, stsz.body + 8);
  if (uniform) sizes.fill(uniform);
  else if (stsz.body + 12 + count * 4 > stsz.end) return null;
  else for (let i = 0; i < count; i++) sizes[i] = readUint(bytes, stsz.body + 12 + i * 4, stsz.body + 16 + i * 4);

  const times = new Float64Array(count);
  const durations = new Float64Array(count);
  const runs = readUint(bytes, stts.body + 4, stts.body + 8);
  let at = 0;
  let time = 0;
  for (let run = 0; run < runs && at < count; run++) {
    const p = stts.body + 8 + run * 8;
    if (p + 8 > stts.end) return null;
    const repeat = readUint(bytes, p, p + 4);
    const delta = readUint(bytes, p + 4, p + 8);
    for (let i = 0; i < repeat && at < count; i++, at++) {
      times[at] = time / timescale;
      durations[at] = delta / timescale;
      time += delta;
    }
  }
  if (at < count) return null;

  // Which samples each chunk holds, as first_chunk -> samples in a chunk.
  const entries = readUint(bytes, stsc.body + 4, stsc.body + 8);
  if (!entries) return null;
  const perChunk = [];
  for (let entry = 0; entry < entries; entry++) {
    const p = stsc.body + 8 + entry * 12;
    if (p + 12 > stsc.end) return null;
    perChunk.push({ first: readUint(bytes, p, p + 4), each: readUint(bytes, p + 4, p + 8) });
  }

  const wide = stco.type === "co64";
  const samples = new Array(count);
  let n = 0;
  for (let chunk = 1; chunk <= chunks && n < count; chunk++) {
    let each = 0;
    for (const run of perChunk) {
      if (run.first > chunk) break;
      each = run.each;
    }
    if (!each) return null;
    const p = stco.body + 8 + (chunk - 1) * (wide ? 8 : 4);
    if (p + (wide ? 8 : 4) > stco.end) return null;
    let offset = wide ? readUint(bytes, p, p + 8) : readUint(bytes, p, p + 4);
    for (let i = 0; i < each && n < count; i++, n++) {
      samples[n] = { offset, size: sizes[n], time: times[n], duration: durations[n] };
      offset += sizes[n];
    }
  }
  return n === count ? samples : null;
}

// The encoder's priming, which a player skips: an edit list's media_time.
export function editSeconds(bytes, trak, timescale) {
  const elst = child(bytes, carrier(child(bytes, trak, "edts")), "elst");
  if (!elst || readUint(bytes, elst.body + 4, elst.body + 8) === 0) return 0;
  const size = bytes[elst.body] ? 8 : 4; // version 1 has 64-bit fields
  const at = elst.body + 8 + size;
  // A negative media time (-1: an empty edit) trims nothing.
  return bytes[at] & 0x80 ? 0 : readUint(bytes, at, at + size) / timescale;
}

// The audio index of a plain MP4 file held in `bytes`: its samples and the
// point where its media data starts. null while the moov box is not all there
// (or when the file keeps it after the media data, as fragmented files do).
export function fileIndex(bytes) {
  for (const box of boxes(bytes, 0, bytes.length)) {
    if (box.type === "mdat") return null; // the header comes after the media: not faststart
    if (box.type !== "moov") continue;
    for (const trak of boxes(bytes, box.body, box.end).filter((b) => b.type === "trak")) {
      const mdia = child(bytes, trak, "mdia");
      const hdlr = mdia && child(bytes, mdia, "hdlr");
      if (!hdlr || String.fromCharCode(...bytes.subarray(hdlr.body + 8, hdlr.body + 12)) !== "soun") continue;
      const mdhd = child(bytes, mdia, "mdhd");
      const timescale = mdhd &&
        readUint(bytes, mdhd.body + (bytes[mdhd.body] ? 20 : 12), mdhd.body + (bytes[mdhd.body] ? 24 : 16));
      const samples = sampleTable(bytes, child(bytes, child(bytes, mdia, "minf"), "stbl"), timescale);
      if (!samples) return null;
      const skip = editSeconds(bytes, trak, timescale);
      return {
        samples: skip ? samples.map((sample) => ({ ...sample, time: sample.time - skip })) : samples,
        timescale,
      };
    }
    return null; // a moov without an audio track
  }
  return null;
}
