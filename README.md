<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/safi-logo-paper.svg">
    <img src="assets/brand/safi-logo-ink.svg" alt="Safi" width="320">
  </picture>
</h1>

<p align="center"><b>صافي — watch YouTube without the music</b></p>

<p align="center"><a href="#العربية">العربية ↓</a></p>

Safi (صافي, "clear") is a free browser extension that keeps the voices and
silences the music in YouTube videos. It runs entirely on your device: no
account, no server, no telemetry, no network requests.

Everything below is measured or verified on this machine unless it says
otherwise. Where something is untested, it says so — see
[What is verified](#what-is-verified).

## What it does

Safi runs a two-stem separation model on the video's audio, on your device, and
plays back the **vocals stem** in place of the original track. The accompaniment
stem — music, instruments, most non-vocal sound — is simply not played.

- **How.** The audio the player appends is captured in the page, decoded, cut
  into ~11.9-second windows on a fixed grid, and each window is separated by a
  Spleeter 2-stem model (ONNX, WebAssembly, one CPU thread). Consecutive windows
  crossfade over 46 ms so seams are not audible.
- **It is not a filter.** It is a learned separation, so it handles music under
  speech far better than an EQ or center-channel trick would.
- **It is not perfect.** Separation is statistical: quiet music right behind
  speech, and music with prominent backing vocals, can leave traces, and voices
  can sound slightly duller than the original. Safi says this rather than
  promising silence.
- **It does not save, record, download or export anything.** Audio lives in
  short in-memory buffers and is discarded as playback moves on. Nothing is
  written to disk.
- **It does not circumvent DRM.** Protected audio is detected and reported; it
  is never processed, and the original sound is offered instead.

## Install (local, no store)

Safi is not published to any store. Install the packaged build:

1. Download `dist/safi-0.1.0.zip` and `dist/SHA256SUMS` from this project.
2. Check the file: `sha256sum -c --ignore-missing SHA256SUMS`.
3. Unzip it. Open `chrome://extensions` (Edge: `edge://extensions`), turn on
   **Developer mode**, click **Load unpacked**, pick the unzipped folder.
4. Reload any YouTube tabs that were already open.
5. On first run, choose **Turn on Safi**. Until you do, Safi processes no
   audio.

**Firefox** (desktop and Android): download
`dist/safi-0.1.0-firefox.zip`, open `about:debugging#/runtime/this-firefox`,
choose **Load Temporary Add-on**, and pick the zip. Firefox removes it when
it closes.

Safi needs Chromium 111+ or Firefox 153+ (the Firefox manifest declares
`strict_min_version 153.0`, the same floor the upstream project uses).
It is tested on Chromium 158 (Chrome for Testing); Firefox was not available
in this build environment.

## Using it

- **Turn it on once**, then watch as usual.
- **The player control.** One extra button sits beside YouTube's own. Crossed
  out means music is being silenced for this video. Press it to hear the
  original sound; press again to silence the music.
- **Choose videos yourself.** Open Safi from the toolbar: switch off
  **Silence music by default**, then use the player button per video.
- **If a play button appears in the middle of the video**, press it — the
  browser needed a click before it would play sound.
- **If it cannot process a video**, it says so plainly and offers the original
  sound instead of pretending it worked.

Nothing is uploaded, recorded or saved. See
[the privacy policy](extension/privacy.html), which ships inside the
extension so it needs no network.

## What is verified

Measured on this machine (Node 22, Chrome 158, no CI):

| Claim | Result | How |
|---|---|---|
| Build reproduces exactly | Yes | Spleeter model `sha256 3dc5eaf7…` and ONNX Runtime 1.30.0 files match the pinned hashes in `tools/dependencies.json` |
| Unit tests | 175 pass, 0 fail, 2 skipped | `node --test tests/unit/*.test.mjs` |
| Browser interface tests | 20 of 20 pass | `cd tests && node interface.mjs` in real Chrome 158 |
| Loads as an unpacked extension | Yes | Loaded in Chrome 158 and driven through the real UI |
| No network requests at runtime | Verified by inspection | The package contains no fetch/XHR/WebSocket to any remote host; the model and runtime are in-package |

### Not verified / known limits

- **No published speed benchmark.** No end-to-end performance claim is made.
  A local reference separation of a 40-second synthetic mix took ~2.5 s
  (real-time factor ≈ 0.06) on this machine, but that is one local number, not
  a benchmark, and it is not a promise for your device.
- **Firefox is not fully tested here.** The Firefox package builds and its
  manifest is validated by unit tests, but no Firefox browser was available
  in this environment to run the browser suite.
- **Music removal is approximate, by design and by nature.** See item 2
  above. Some music always remains.
- **DRM-protected audio is not processed.** Safi detects it and says so.
- **Only YouTube is supported** (`youtube.com`, `m.youtube.com`,
  `youtube-nocookie.com`). Broader sites are not implemented; the manifest
  asks for nothing beyond those hosts and `storage`.

## Development

```sh
./setup.sh          # builds the content script, the model and the runtime
./setup.sh --dev    # also installs the test tools
npm run build       # rebuild extension/content.bundle.js after editing modules
node tools/brand.mjs  # regenerate icons and logo lockups
```

Then load the `extension` folder as an unpacked extension. The model and the
ONNX Runtime files are downloaded from pinned URLs and checked against
pinned SHA-256 values; they are not committed.

- [Testing](docs/testing.md)
- [Try it by hand](docs/MANUAL-TESTING.md)
- [How it works](docs/how-it-works.md)
- [Packaging and release](docs/release.md)
- [Permissions, and why each one exists](docs/PERMISSIONS.md)
- [Credits and licensing](docs/CREDITS.md)
- [Translations](docs/translations.md)

## License and credit

MIT. See [LICENSE](LICENSE) and [extension/THIRD_PARTY_NOTICES.txt](extension/THIRD_PARTY_NOTICES.txt).

Safi is a rebranded derivative of
[Musicless](https://github.com/ieasybooks/musicless) by الكتب المُيسّرة
(MIT), which is itself derived from `nomusic`. The upstream copyright notice
is preserved in [LICENSE](LICENSE) and in the extension's own license file.
The separation model is Deezer's Spleeter (MIT); inference is ONNX Runtime Web
(Microsoft, MIT); time-stretching is SoundTouchJS (MPL-2.0, unmodified). Full
detail in [docs/CREDITS.md](docs/CREDITS.md).

The Safi name, the aperture mark and all artwork here are original to this
project and are not derived from the upstream brand.

---

<a id="العربية"></a>

## العربية

**صافي** إضافة متصفح مجانية تُبقي الأصوات وتُسكت الموسيقى في فيديوهات
YouTube. تعمل بالكامل على جهازك: لا حساب، ولا خادم، ولا قياسات، ولا طلبات
شبكة.

### ما تفعله

1. **تُسكت الصوت الموسيقي وحده.** عندما يكون الصوت موسيقى بلا كلام ذي معنى —
   فيديوهات التصنيف الموسيقي في YouTube، أو إعلان يبدأ قبل فيديوك — يُكتم.
   ويبقى الكلام والحوار والغناء كما هو.
2. **تُخفّف الموسيقى في الصوت المختلط.** عندما يشترك الكلام والموسيقى في المسار
   نفسه، تُطبّق «صافي» مرشّح حضور صوتي: قطع الترددات المنخفضة تحت نطاق الصوت
   البشري، ورفع لطيف لحضور الكلام، وطرح القناة الوسطى اختياريًا (فالموسيقى
   غالبًا في المنتصف في المحتوى المجسَّم). هذا يجعل الموسيقى **أقل حضورًا**،
   و**لا يمكنه إزالتها تمامًا**. وتقول «صافي» ذلك في واجهتها بدلًا من أن تعد
   بالصمت الكامل. وأفضل نتيجة على السماعات مع محتوى مجسَّم.

لا تحفظ شيئًا ولا تسجّله ولا تُنزّله ولا تُصدّره، ولا تتجاوز الحماية من النسخ:
الصوت المحمي يُكتشف ويُبلَّغ عنه، ولا تُعالجه.

### التثبيت (محليًا، بلا متجر)

1. نزّل `dist/safi-0.1.0.zip` و`dist/SHA256SUMS` معًا.
2. تحقّق: `sha256sum -c --ignore-missing SHA256SUMS`.
3. فُكّ الضغط، ثم افتح `chrome://extensions` وفعّل **وضع المطوّر**، واضغط
   **Load unpacked** واختر المجلد.
4. أعد تحميل أي تبويب YouTube كان مفتوحًا.
5. في أول تشغيل اختر **تفعيل «صافي»**. وقبل ذلك لا تُعالج أي صوت.

**Firefox**: نزّل `safi-0.1.0-firefox.zip`، وافتح
`about:debugging#/runtime/this-firefox`، واختر **Load Temporary Add-on**،
ثم اختر الملف المضغوط.

### التحقق والحدود

| ما تحقّق | النتيجة |
|---|---|
| إعادة البناء مطابقة | نعم — تجزئات النموذج والمحرّك مطابقة للقيم المثبَّتة |
| اختبارات الوحدة | 175 ناجحًا، 0 فاشل، 2 متجاوز |
| اختبارات الواجهة في متصفح حقيقي | 20 من 20 في Chrome 158 |
| لا طلبات شبكة أثناء التشغيل | مؤكَّد بالفحص: النموذج والمحرّك داخل الحزمة |

**لم يتحقّق:** لا يوجد قياس سرعة منشور (رقم محلي واحد لا يُعدّ مقياسًا)؛
Firefox لم يُختبر في متصفح هنا؛ إزالة الموسيقى تقريبية بطبيعتها؛ الصوت المحمي
من النسخ لا يُعالج؛ والمواقع المدعومة هي YouTube فقط.

### الترخيص

MIT. راجع [LICENSE](LICENSE) و[docs/CREDITS.md](docs/CREDITS.md).
«صافي» نسخة مُعاد تسميتها من [Musicless](https://github.com/ieasybooks/musicless)
لـ«الكتب المُيسّرة» (MIT)، وحقوقها الأصلية محفوظة في ملف الترخيص.
