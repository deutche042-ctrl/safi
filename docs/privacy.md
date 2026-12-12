# Safi privacy policy / سياسة الخصوصية

Safi ships its privacy policy inside the extension, so it is readable with no
network and cannot drift from the build: `extension/privacy.html`. The page
carries both English and Arabic.

**Summary.** Safi has no servers, no accounts, no analytics and makes no
network requests. It reads the video's audio in memory to separate music from
voices and discards it as playback moves on. It stores exactly two settings in
the browser's own extension storage: whether it is on, and whether music is
removed by default. If the browser syncs extension settings, those two values
may sync between your signed-in devices; nothing else does. The separation
model and the inference runtime ship inside the package and are loaded from it.

---

سياسة الخصوصية مضمّنة داخل الإضافة نفسها، فتُقرأ دون شبكة ولا تنفصل عن النسخة
التي ثبّتها المستخدم: `extension/privacy.html`، وتحتوي النصين العربي
والإنجليزي.

**الخلاصة.** لا خوادم ولا حسابات ولا تحليلات ولا طلبات شبكة. يقرأ «صافي» صوت
الفيديو في الذاكرة لفصل الموسيقى عن الأصوات ويُهمله مع تقدّم التشغيل. ويخزّن
إعدادين فقط في تخزين الإضافات الخاص بمتصفحك: هل هو مفعّل، وهل تُزال الموسيقى
افتراضيًا. وإذا كان متصفحك يزامن إعدادات الإضافات فقد تنتقل هاتان القيمتان بين
أجهزتك المسجَّلة؛ ولا ينتقل غيرهما. نموذج الفصل ومحرّك التشغيل داخل الحزمة
ويُحمَّلان منها.
