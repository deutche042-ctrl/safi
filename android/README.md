# Safi for Android

Removes the background music from a **video or audio file** and saves a copy
with the voices kept. Everything runs on the phone; nothing is uploaded. This is
the same idea and the same engine as the browser extension, running as a native
app that keeps working with the screen locked.

## What it does today

- **File in, cleaned file out.** Pick a video or audio file (or share one to
  Safi from any app), wait while it works, and it saves `Music/Safi/safi-*.wav`
  with most of the music removed.
- **Runs to completion.** The work happens in a foreground service with a
  notification, so it is not killed when you switch apps or lock the screen.
  It is CPU work, so the phone gets warm while it runs; that is expected and
  it does not run unless you start it.
- **On-device only.** Spleeter 2-stem (MIT) runs through ONNX Runtime for
  Android. The model ships inside the APK. There are no servers and no network
  permission.

## What it does NOT do (read this)

- **It does not remove music from live audio of other apps** (Spotify, a call, a
  game) in real time. Android only exposes other apps' audio through
  `AudioPlaybackCapture`, which cannot capture DRM/protected audio and which
  many apps opt out of, and this model works on ~11.9 s windows (about 12 s of
  latency), so it is not suited to live playback. This app deliberately does the
  honest thing: it processes files, where it can be correct and not leak music.
- It is not a guarantee of silence. Music right behind speech, and loud singing,
  can leave traces. It does not touch copy-protected files.
- It is a **sideloaded** app (self-signed), not on Google Play.

## Build

Needs JDK 17 and the Android SDK (platform 34, build-tools 34.0.0).

```sh
# from this android/ directory
export JAVA_HOME=/path/to/jdk-17
export ANDROID_HOME=/path/to/android-sdk
./gradlew :app:assembleRelease      # or use the project's gradle 8.7
# output: app/build/outputs/apk/release/app-release.apk
```

`local.properties` must point `sdk.dir` at your SDK. The model is already at
`app/src/main/assets/spleeter-2stems.onnx` (sha256
`3dc5eaf7…3a50de`, the same file the extension uses).

The keystore `safi-release.jks` (password `safipass`) signs the release build.
Replace it with your own before you distribute.

## How it is verified

- `Grid`, `Dsp`, and the windowing loop in `Separator` are a straight port of
  `extension/grid.js`, `extension/dsp.js`, and `tests/reference.py`.
- On the JVM these were checked against that Python reference:
  - magnitude spectrogram: max error `7.6e-6` (relative `9e-8`)
  - masked inverse STFT: identical within float32
  - full windowing + crossfade over 5 windows: **SNR 141 dB**
  - ONNX mask from the shipped model via ONNX Runtime: **exact** (0 error)
- The APK builds, is signed, bundles both ARM ABIs, and its model hash matches
  the pinned one.

## Files

| File | Role |
| --- | --- |
| `MainActivity.java` | one screen: live mode (any app) + pick a file, show progress |
| `LiveService.java` | **live mode**: `AudioPlaybackCapture` → streaming separation → playback + on-screen bubble |
| `SeparationService.java` | foreground service; decode → resample → separate → write WAV |
| `AudioDecoder.java` | `MediaExtractor`/`MediaCodec` → interleaved float PCM |
| `Resampler.java` | windowed-sinc resampler to 44.1 kHz (from `dsp.js`) |
| `Separator.java` | ONNX Runtime session + fixed-grid windowing/crossfade |
| `Dsp.java`, `Grid.java` | the spectrogram + masked inverse STFT (the engine) |
| `WavWriter.java` | 16-bit PCM WAV to a content `Uri` |

## Live mode — "remove music from any app"

The second mode reads the phone's own audio output and plays it back with the
music removed, while a bubble on screen says it is working.

**How it works.** `LiveService` uses `MediaProjection` +
`AudioPlaybackCapture` (Android 10+) to copy the audio other apps play, runs it
through the same model in short buffered blocks, and plays the cleaned audio on
the accessibility stream. Because the source app keeps playing, the service
turns the media stream volume down for the session (the capture tap is before
the device volume, so the copy is unaffected) so you hear one signal, not two.

**Hard limits — stated plainly, not hidden:**

- **Only capturable apps.** Android only allows capture of audio whose usage is
  MEDIA / GAME / UNKNOWN and whose app has not opted out. Apps that opt out —
  **Spotify, Netflix and most DRM players** — produce **silence**. YouTube,
  TikTok, Facebook, Instagram, SoundCloud, browsers and local players generally
  do allow it, but this varies by app version.
- **A few seconds of delay.** The model needs a window of audio, so the clean
  sound lags the original by about the window length (~5–6 s by default). This
  is not a bug; it is the model's design.
- **Cannot replace another app's output.** Android gives no way for one app to
  mute or replace another app's audio. The volume-lowering trick approximates
  it; on some devices the original may still be faintly audible.
- **Requires permissions**: `RECORD_AUDIO`, screen/audio capture consent, and
  (for the bubble) "display over other apps".

**Verified:** the code compiles, the APK is signed, and the manifest declares
`RECORD_AUDIO`, `FOREGROUND_SERVICE_MEDIA_PROJECTION`, `SYSTEM_ALERT_WINDOW` and
the `mediaProjection` service type. **Not verified:** it has not been run on a
real device (no emulator/KVM in this sandbox), so live capture, the volume
trick, and bubble behaviour are untested at runtime. Test on a real phone and
expect to tune the window size and the mute behaviour per device.

## License

MIT, same as the extension. The model is Spleeter 2-stem (Deezer/MIT) through
sherpa-onnx's ONNX export. ONNX Runtime is Microsoft/MIT.
