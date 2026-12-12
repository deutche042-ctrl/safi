# Safi engine — porting notes

This document explains how to build a native ("engine") port of the Safi audio
separator and what has been verified so far. It is the contract the Android app
follows, and the checklist for any other platform.

## What the engine must do

Given a stereo 44.1 kHz float PCM buffer, produce four stereo 44.1 kHz stems:

| index | stem |
| --- | --- |
| 0 | vocals |
| 1 | drums |
| 2 | bass |
| 3 | other |

The interface (`SeparationEngine`) is a single blocking call:

```
float[][] separate(float[] left, float[] right) throws Exception
```

Returns `new float[4][2][]` shaped `[stem][channel][sample]`, same length as the
input. Streaming is handled by the caller (feed blocks, keep the tail overlap).

## Pipeline

1. **Resample** input to 44.1 kHz mono-per-channel if needed.
2. **STFT**: Hann window, `n_fft = 4096`, `hop = 1024`, centred, complex
   spectrum per channel.
3. **Magnitude**: `sqrt(re^2 + im^2)` for bins `0..1023` (the model was trained on
   the first 1024 bins of a 2048-bin spectrum — bins ≥ 1024, i.e. above ~11 kHz,
   are intentionally not used). Scale the input block to −24 dBFS RMS first,
   with gain clamped to ±30 dB.
4. **Model**: stack the two channels into the Spleeter 2-stem ONNX input
   `x` of shape `[2, 1, 512, 1024]` (channel, 1, frames, bins). The symbolic
   `num_splits` dimension is fixed to 1. Output is a soft mask `mask` with the
   same shape.
5. **Masked ISTFT**: multiply the complex spectrum by the mask, add the
   conjugate-symmetric tail, inverse real FFT, Hann-window overlap-add with hop
   1024.
6. **Fixed grid**: process in windows of `WINDOW_SAMPLES = 522240`
   (~11.84 s at 44.1 kHz), stepping `STRIDE_SAMPLES = 522240 − 2048 = 520192`.
   Adjacent windows overlap by `OVERLAP_SAMPLES = 2048` (46 ms) and are
   **overlap-added** with complementary linear fade-in/fade-out (weights
   `(i + 0.5) / 2048`). Windows are aligned to sample 0 of the whole file, not to
   playback position, so the result is deterministic.

## Constants (must match exactly)

```
RATE            = 44100
N_FFT           = 4096
HOP             = 1024
FRAMES          = 512          // model frame count per window
BINS            = 1024         // model bins
WINDOW_SAMPLES  = 522240       // ~11.84 s
OVERLAP_SAMPLES = 2048         // ~46 ms crossfade
STRIDE_SAMPLES  = 520192
INPUT_RMS       = -24 dBFS target, gain clamped to [1/30, 30] (+/-30 dB)
```

## Status per platform

| Platform | Engine | Verified how |
| --- | --- | --- |
| Chromium / Firefox (extension) | ONNX Runtime **Web** (WASM, 1 thread) | RTF 0.06, SNR +11.09 dB on a real track (see `PROGRESS.md`) |
| Android (native) | ONNX Runtime **for Android** 1.19.2 | DSP/windowing/inference match the Python reference on the JVM (SNR 141 dB, mask exact); APK builds and is signed. **Not run on a device in this sandbox** (no KVM/emulator). |
| iOS / macOS | — | Not built. ONNX Runtime supports it; the same constants apply. |
| Desktop (Win/mac/Linux) | — | Not built. Straight port: same ONNX model, same grid. |

## Porting beyond Android

The engine is pure arithmetic plus one ONNX model, so any platform with an ONNX
Runtime (or a converter to Core ML / TFLite / WebGPU) can run it. The work is:

1. Reimplement `Grid` + `Dsp` (FFT, STFT, masked ISTFT) — these are ~250 lines
   and are the only place numerical fidelity matters. Validate against
   `tests/reference.py` the same way the Android port was
   (`max|err|` around `1e-7`, SNR > 100 dB on the windowing test).
2. Load `spleeter-2stems.onnx`, fix `num_splits = 1`, feed `[2,1,512,1024]`.
3. Implement the fixed-grid overlap-add loop from step 6 above.

For real-time use, the ~12 s model window makes true live removal impractical on
today's phones; a streaming/stateful model would be needed. File processing is
the honest, working case.
