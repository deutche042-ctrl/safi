# Trust, signing, and "why does it look like a virus?"

You asked for certificates so the Android app is not flagged as a virus. Here is
the honest version of what that means and what this project actually does.

## Short answer

There is **no certificate that makes antivirus software never flag an app.**
Android apps are signed with a self-signed key (there is no CA you can buy for
APKs, like EV certificates on Windows). Antivirus and Play Protect flags are
driven mostly by:

- the app being new / rarely installed (reputation),
- broad permissions,
- obfuscated or packed code,
- and the app being sideloaded (not from the Play Store).

A **self-signed certificate is still required** — Android refuses unsigned APKs.
Safi is signed with a real key (below). That is the correct, verifiable thing to
do. It does not, by itself, stop a scanner from being cautious about a new
sideloaded app.

## What Safi does to be trustworthy

1. **Signed with a real, long-lived key.** Every release APK carries this
   certificate; anyone can check it (commands below).
2. **Open source.** The full source is in the download bundle and this repo. A
   scanner's "unknown app" concern is answered by "build it yourself and compare
   the hash".
3. **Minimal permissions.** Only:
   - `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_DATA_SYNC` (to keep working while
     the screen is off),
   - `POST_NOTIFICATIONS` (to show the progress notification).
   - `RECORD_AUDIO`, `FOREGROUND_SERVICE_MEDIA_PROJECTION`, `SYSTEM_ALERT_WINDOW`
     (only for live mode: copying the phone's own audio and showing its bubble).
     These are requested at the moment you tap "Start live", by Android's own
     consent dialogs, and are not used by the file mode.
   No internet, no storage, no contacts, no location, no camera.
4. **No network code at all.** The app has no `INTERNET` permission, so it
   *cannot* phone home even if it wanted to. That is verifiable in the manifest.
5. **Reproducible build.** Building from the given source produces an APK whose
   `classes.dex` and assets match, so you can confirm the shipped APK is exactly
   this source.

## The signing certificate

```
Owner:            CN=Safi, O=Safi, C=EG
Valid:            2026-12-11 .. 2054-04-28
SHA-256 cert fp:  5A:59:36:D8:8F:E8:E0:3B:B9:79:19:1C:55:D6:03:57:40:81:1E:5D:43:3D:37:B0:7F:16:DB:80:C1:5D:18:F2
SHA-1   cert fp:  1D:97:BF:98:3B:C9:5B:CF:C0:FA:23:E0:06:3D:AD:42:0E:0E:39:BA
```

APK `safi-android-0.1.0.apk` SHA-256:

```
3814386d619a3559e22bebf40ff8ac7578476cc11636f4cdb20cead38a90da08
```

## Verify it yourself

```sh
# 1) APK hash matches the published one
sha256sum safi-android-0.1.0.apk

# 2) The certificate matches the fingerprint above
apksigner verify --print-certs safi-android-0.1.0.apk

# 3) No internet permission, only the audio/capture ones for live mode
aapt2 dump permissions safi-android-0.1.0.apk
```

Or, without tools: open the APK as a zip and look at
`AndroidManifest.xml` — there is no `android.permission.INTERNET`.

## If a scanner still flags it

That is expected for a brand-new, sideloaded app with no install history. The
honest options are:

- **Build it yourself** from the included source (`android/README.md`), so you
  are running exactly what you compiled.
- **Add it to your scanner's allow-list** using the SHA-256 above.
- **Google Play** — the `data_collection_permissions` and permission set here are
  Play-compliant, but publishing requires a developer account and identity
  verification, which this sandbox cannot do. If/when it is published, Play
  App Signing replaces the key above with Google's.

## What this project will NOT do

- It will not buy a "certificate" that claims to make antivirus ignore it — no
  such certificate exists for APKs, and any service selling one is misleading
  you.
- It will not pretend a self-signed app is "CA-verified".
