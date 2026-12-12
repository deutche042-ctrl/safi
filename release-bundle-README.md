# صافي — Safi · حزمة الإصدار الكاملة

كل ما يخص «صافي» في مجلد واحد. اختر ما تحتاجه.

| المجلد | المحتوى |
| --- | --- |
| `1-extension-chrome/` | إضافة كروم/إيدج/أوبرا (`safi-0.1.0.zip`). فك الضغط، ثم `chrome://extensions` ← وضع المطوّر ← Load unpacked. |
| `2-extension-firefox/` | إضافة فايرفوكس (`safi-0.1.0-firefox.zip`). `about:debugging` ← Load Temporary Add-on. |
| `3-android/` | تطبيق أندرويد موقّع (`safi-android-0.1.0.apk`) + شيفرته + `TRUST.md` (التوقيع والبصمات). |
| `4-website/` | الموقع الكامل (عربي/إنجليزي، تجربة صوتية حقيقية، صفحة تحميل). افتح `index.html` أو انشره على أي استضافة ثابتة. |
| `5-videos/` | فيديوهات ترويجية صامتة (عربي/إنجليزي + نسخة مربعة للسوشيال). |
| `6-marketing/` | صور السوشيال + نصوص المنشورات (عربي/إنجليزي). |
| `7-source/` | شيفرة مصدر الإضافة الكاملة (MIT) + `ENGINE.md`. |

## تحقّق من السلامة
`SHA256SUMS` في جذر الحزمة. تحقّق بـ:
```sh
sha256sum -c SHA256SUMS
```

## ما هو صافي؟
إضافة مجانية مفتوحة المصدر تنزع الموسيقى من صوت الفيديو على جهازك وحده — بلا سيرفر، بلا حساب، بلا تتبّع. صدقة جارية، مشتقة من مشروع Musicless (MIT).

---

# Safi — full release bundle (English)

Everything about Safi in one folder. Pick what you need.

| Folder | Contents |
| --- | --- |
| `1-extension-chrome/` | Chrome/Edge/Opera extension. Unzip, then `chrome://extensions` → Developer mode → Load unpacked. |
| `2-extension-firefox/` | Firefox add-on. `about:debugging` → Load Temporary Add-on. |
| `3-android/` | Signed Android APK + its source + `TRUST.md` (signing & fingerprints). |
| `4-website/` | The full website (AR/EN, real audio demo, download page). Open `index.html` or host it anywhere static. |
| `5-videos/` | Silent promo videos (AR/EN + square social cut). |
| `6-marketing/` | Social images + post copy (AR/EN). |
| `7-source/` | Full extension source (MIT) + `ENGINE.md`. |

## Verify integrity
`SHA256SUMS` at the bundle root. Check with:
```sh
sha256sum -c SHA256SUMS
```

Safi is a free, open-source extension that removes music from video audio **on your device alone** — no server, no account, no tracking. Sadaqah jariyah, derived from Musicless (MIT).
