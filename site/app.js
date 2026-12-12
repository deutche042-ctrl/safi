/* Safi site — i18n, scroll reveals, sticky header, count-up, A/B demo player. No deps. */
(function () {
  "use strict";

  var EN = {
    nav_product: "Product", nav_demo: "Demo", nav_proof: "Proof", nav_faq: "FAQ", nav_cta: "Download",
    hero_eyebrow: "Sadaqah jariyah · no ads · no account",
    hero_title: 'Remove the music from a video — <span class="grad">on your device alone.</span>',
    hero_lead: "Safi is a free, open-source extension that separates voices from music inside your browser, without anything leaving your device. No server, no sign-up, no tracking.",
    cta_get: "Download Safi free", cta_try: "Try the sample",
    note1: "Chrome & Firefox", note2: "Android app", note3: "Works offline",
    strip1: "No server", strip2: "No account", strip3: "No tracking", strip4: "Open-source model", strip5: "MIT", strip6: "Entirely free",
    sc_eyebrow: "The product", sc_title: "It lives inside the player you already know",
    sc_sub: "One button on the video. Press it and the music is gone, leaving the voice alone — on desktop and phone.",
    sc1_eyebrow: "In the browser", sc1_h: "The Safi button in the video player",
    sc1_p: "A small round button appears next to the player controls. Press it to remove the music, press again to restore the original sound. Nothing changes in how you use the video.",
    sc1_t1: "Chrome", sc1_t2: "Firefox", sc1_t3: "Edge",
    sc2_eyebrow: "On the phone", sc2_h: "A standalone Android app",
    sc2_p: "Pick any video or audio file and Safi saves you a clean copy with no music in Music/Safi. Works offline, with no network permission at all.",
    sc2_t1: "Android 8+", sc2_t2: "Offline", sc2_t3: "No account",
    demo_eyebrow: "A real trial", demo_title: "Hear the difference",
    demo_sub: "Switch between “original” and “after Safi”. Both files were actually produced by running the model inside this project.",
    demo_orig: "Original", demo_after: "After Safi",
    demo_caption: "A synthetic demo clip (music + singing) generated in this project, then separated by the actual model. The result is the voice alone.",
    vid_eyebrow: "A quick look", vid_title: "Safi in 21 seconds",
    vid_sub: "A silent, music-free video: how the extension works from the first click to the clean voice.",
    how_eyebrow: "How it works", how_title: "Three steps, all on your device",
    how_sub: "No file is ever uploaded to any server. All processing happens in your browser or phone.",
    how1_t: "Capture the video's audio", how1_p: "Safi reads the audio track from the video player and turns it into a signal the model understands.",
    how2_t: "Separate voice from music", how2_p: "It runs the open-source Spleeter model on your own processor, keeping the voice and discarding the rest.",
    how3_t: "Play clean audio", how3_p: "The voice plays instantly on the same player, or is saved as an audio file in the Android version.",
    feat_eyebrow: "Features", feat_title: "Built to be honest with you",
    feat_sub: "It asks for no money, hides nothing, and collects nothing about you.",
    f1_t: "Full privacy", f1_p: "No server, no tracking. Files are processed on your device and never sent anywhere.",
    f2_t: "Free, no limits", f2_p: "No subscription and no paid tier. The code is fully open source.",
    f3_t: "Works offline", f3_p: "The model ships inside the package, so it needs no connection after install.",
    f4_t: "Chrome, Firefox & Android", f4_p: "The same idea on desktop and phone, with the same engine.",
    f5_t: "A measured engine", f5_p: "The speed and separation figures come from real runs, not promises.",
    f6_t: "Sadaqah jariyah", f6_p: "Built to serve halal listening. No profit, no ads, no data.",
    proof_eyebrow: "Proof", proof_title: "Numbers from real runs",
    proof_sub: "We never claim “100% removal”. These are the latest figures measured on this project.",
    m1: "Processing time / audio time (RTF)", m2: "Voice retained (SNR)", m3: "Correlation with the original voice", m4: "Passing unit tests",
    pt_h1: "Value", pt_h2: "Result", pt_h3: "Status",
    pt_r1a: "Voice separation (SNR)", pt_r2a: "Processing speed", pt_r3a: "Android engine vs Python reference",
    pt_r4a: "Interface tests in Chrome", pt_r5a: "Other sites (Facebook/TikTok)",
    pt_verified: "Measured", pt_verified2: "Measured", pt_verified3: "Measured", pt_verified4: "Measured", pt_unverified: "Not verified live", pt_na: "Experimental",
    dl_eyebrow: "Download", dl_title: "Download Safi", dl_sub: "Every file is signed and checked with SHA-256. Pick what fits you.",
    dl_chrome_os: "Chrome / Edge / Opera", dl_ext: "Safi browser extension", dl_chrome_meta: "Install via Developer mode (Load unpacked)",
    dl_ff: "Safi for Firefox", dl_ff_meta: "about:debugging ← Load Temporary Add-on",
    dl_android: "Safi for Android", dl_android_meta: "Live mode for any app + file mode ← remove music ← hear the clean voice",
    dl_src_os: "For developers", dl_src: "Source code", dl_src_meta: "MIT · full history · builds from scratch",
    dl_all_os: "Everything in one file", dl_all: "The complete bundle",
    dl_all_meta: "Extension (Chrome + Firefox) + Android + website + videos + marketing material + source",
    dl_get: "Download →", dl_verify: "Verify integrity:",
    donate_title: "Sadaqah jariyah",
    donate_p: "Safi is completely free and asks nothing of you. If it benefits you, make du'a for us, or share it with someone who needs it. That alone is enough.",
    donate_share: "Share Safi", donate_learn: "How can I help?",
    donate_verse: "“Whatever good you send ahead for yourselves, you will find with Allah.”",
    faq_eyebrow: "Questions", faq_title: "Frequently asked",
    q1: "Is Safi really free?", a1: "Yes. Entirely free, with no subscription and no paid tier. The code is open source under the MIT licence.",
    q2: "Are my files sent to a server?", a2: "No. All processing happens on your device. There is no server in the project at all, and no network request after install.",
    q3: "Does it remove music 100%?", a3: "We do not promise that. It separates the voice at a high ratio, but traces can remain in busy passages. The figures above come from real runs.",
    q4: "Does it work on a phone?", a4: "Yes, via the Android app: pick a video and it saves you a clean audio copy. It does not work on live audio from other apps in real time.",
    q5: "Does it work on Facebook/TikTok/Instagram?", a5: "YouTube is what is tested. Facebook's player is now read too: it sends one plain video file, and Safi fetches that file and takes its audio from it (verified on a local test file, not yet on the live site). TikTok, Instagram, X and the rest stay experimental until they are run for real.",
    q6: "Does it bypass DRM?", a6: "No. Safi detects protected content and leaves it untouched, so its original sound plays; it does not circumvent protection in any way.",
    foot_credit: "Safi is derived from the Musicless project (MIT) — same spirit, new name and identity.",
    foot_c1: "Product", foot_l1: "Product", foot_l2: "Demo", foot_l3: "Download",
    foot_c2: "Project", foot_l4: "Proof", foot_l5: "FAQ", foot_l6: "Source",
    foot_c3: "Spirit", foot_l7: "Sadaqah jariyah", foot_l8: "Privacy",
    foot_noserver: "No server", foot_notrack: "No tracking", foot_free: "Free",
    foot_rights: "© 2026 Safi · Sadaqah jariyah · made to be of benefit."
  };

  var els = document.querySelectorAll("[data-i18n]");
  var elsHtml = document.querySelectorAll("[data-i18n-html]");
  var original = {};
  els.forEach(function (el) { original[el.getAttribute("data-i18n")] = el.innerHTML; });
  var originalHtml = {};
  elsHtml.forEach(function (el) { originalHtml[el.getAttribute("data-i18n-html")] = el.innerHTML; });

  var isEn = false;

  function applyLang(en) {
    isEn = en;
    document.documentElement.lang = en ? "en" : "ar";
    document.documentElement.dir = en ? "ltr" : "rtl";
    document.body.classList.toggle("en", en);
    var label = en ? "التبديل إلى العربية" : "Switch to English";
    var b = document.getElementById("langBtn");
    if (b) { b.setAttribute("aria-label", label); b.setAttribute("lang", en ? "ar" : "en"); }
    document.getElementById("langBtn").textContent = en ? "AR" : "EN";
    var pv = document.getElementById("promoVid");
    if (pv) { var src = en ? "videos/safi-promo-en.mp4" : "videos/safi-promo-ar.mp4"; var so = pv.querySelector("source"); if (so && so.getAttribute("src") !== src) { so.setAttribute("src", src); pv.load(); } }
    els.forEach(function (el) {
      var k = el.getAttribute("data-i18n");
      var v = en ? EN[k] : original[k];
      if (v != null) el.innerHTML = v;
    });
    elsHtml.forEach(function (el) {
      var k = el.getAttribute("data-i18n-html");
      var v = en ? EN[k] : originalHtml[k];
      if (v != null) el.innerHTML = v;
    });
  }

  var langBtn = document.getElementById("langBtn");
  langBtn.addEventListener("click", function () { applyLang(!isEn); });
  if (/[?&]lang=en/.test(location.search) || location.hash === "#en") applyLang(true);

  /* ---------- sticky header ---------- */
  var header = document.getElementById("header");
  function onScroll() {
    header.classList.toggle("scrolled", window.scrollY > 40);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- reveal on scroll ---------- */
  document.documentElement.classList.add("js");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    document.querySelectorAll(".reveal").forEach(function (el) { io.observe(el); });
  } else {
    document.querySelectorAll(".reveal").forEach(function (el) { el.classList.add("in"); });
  }

  /* ---------- count-up ---------- */
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function countUp(el) {
    var target = parseFloat(el.getAttribute("data-count"));
    if (reduceMotion) { el.textContent = target.toFixed(parseInt(el.getAttribute("data-dec") || "0", 10)); return; }
    var dec = parseInt(el.getAttribute("data-dec") || "0", 10);
    var start = null, dur = 1400;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min(1, (ts - start) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = (target * eased).toFixed(dec);
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = target.toFixed(dec);
    }
    requestAnimationFrame(step);
  }
  if ("IntersectionObserver" in window) {
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { countUp(e.target); cio.unobserve(e.target); } });
    }, { threshold: 0.5 });
    document.querySelectorAll("[data-count]").forEach(function (el) { cio.observe(el); });
  }

  /* ---------- demo player ---------- */
  var audio = new Audio();
  var sources = { mix: "audio/mix.mp3", voc: "audio/vocals.mp3" };
  audio.src = sources.mix;
  audio.preload = "auto";

  var wave = document.getElementById("wave");
  var BARS = 64;
  var barEls = [];
  for (var i = 0; i < BARS; i++) {
    var s = document.createElement("span");
    var h = 8 + Math.abs(Math.sin(i * 0.7) * Math.cos(i * 0.23)) * 50;
    s.style.height = h.toFixed(0) + "px";
    wave.appendChild(s);
    barEls.push(s);
  }

  var playBtn = document.getElementById("playBtn");
  var icPlay = document.getElementById("icPlay");
  var icPause = document.getElementById("icPause");
  var curTime = document.getElementById("curTime");
  var durTime = document.getElementById("durTime");
  var tabMix = document.getElementById("tabMix");
  var tabVoc = document.getElementById("tabVoc");

  function fmt(t) { if (!isFinite(t)) t = 0; var m = Math.floor(t / 60), s = Math.floor(t % 60); return m + ":" + (s < 10 ? "0" : "") + s; }
  function setPlaying(p) {
    icPlay.style.display = p ? "none" : "";
    icPause.style.display = p ? "" : "none";
    playBtn.setAttribute("aria-pressed", p ? "true" : "false");
    playBtn.setAttribute("aria-label", (p ? "إيقاف" : "تشغيل"));
    playBtn.classList.toggle("playing", p);
  }
  function paintWave(frac) {
    var upto = Math.round(frac * BARS);
    for (var i = 0; i < BARS; i++) barEls[i].classList.toggle("on", i < upto);
    var pct = Math.round(Math.max(0, Math.min(1, frac)) * 100);
    if (wave) {
      wave.setAttribute("aria-valuenow", String(pct));
      wave.setAttribute("aria-valuetext", fmt(frac * (audio.duration || 0)));
    }
  }

  var pendingSeek = null;
  function selectTab(name) {
    var wasPlaying = !audio.paused;
    var t = audio.currentTime || 0;
    pendingSeek = t;
    audio.src = sources[name];
    try { audio.currentTime = t; } catch (err) { /* metadata is not ready yet; the seek is retried below */ }
    var isMix = name === "mix";
    tabMix.classList.toggle("active", isMix);
    tabVoc.classList.toggle("active", !isMix);
    tabMix.setAttribute("aria-selected", isMix ? "true" : "false");
    tabVoc.setAttribute("aria-selected", isMix ? "false" : "true");
    if (wasPlaying) {
      var playing = audio.play();
      if (playing && playing.catch) playing.catch(function () { setPlaying(false); });
    }
  }
  audio.addEventListener("loadedmetadata", function () {
    if (pendingSeek == null) return;
    var t = pendingSeek;
    pendingSeek = null;
    if (t > 0 && t < (audio.duration || 0)) {
      try { audio.currentTime = t; } catch (err) { /* ignore: keep the default start */ }
    }
  });

  playBtn.addEventListener("click", function () {
    if (audio.paused) {
      var p = audio.play();
      if (p && p.catch) p.catch(function () { setPlaying(false); });
    } else {
      audio.pause();
    }
  });
  tabMix.addEventListener("click", function () { selectTab("mix"); });
  tabVoc.addEventListener("click", function () { selectTab("voc"); });
  audio.addEventListener("play", function () { setPlaying(true); });
  audio.addEventListener("pause", function () { setPlaying(false); });
  audio.addEventListener("timeupdate", function () {
    curTime.textContent = fmt(audio.currentTime);
    paintWave(audio.duration ? audio.currentTime / audio.duration : 0);
  });
  function syncDur() { if (audio.duration && isFinite(audio.duration)) durTime.textContent = fmt(audio.duration); }
  audio.addEventListener("loadedmetadata", syncDur);
  audio.addEventListener("durationchange", syncDur);
  audio.addEventListener("canplay", syncDur);
  if (audio.readyState >= 1) syncDur();
  audio.addEventListener("ended", function () { setPlaying(false); paintWave(0); });
  function seekTo(frac) {
    if (!audio.duration || !isFinite(audio.duration)) return;
    frac = Math.max(0, Math.min(1, frac));
    audio.currentTime = frac * audio.duration;
    paintWave(frac);
  }
  wave.addEventListener("click", function (e) {
    if (!audio.duration) return;
    var r = wave.getBoundingClientRect();
    var frac = (e.clientX - r.left) / r.width;
    if (document.documentElement.dir === "rtl") frac = 1 - frac;
    seekTo(frac);
  });
  wave.addEventListener("keydown", function (e) {
    var step = e.shiftKey ? 0.1 : 0.02;
    var now = audio.duration ? audio.currentTime / audio.duration : 0;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); seekTo(now + step); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); seekTo(now - step); }
    else if (e.key === "Home") { e.preventDefault(); seekTo(0); }
    else if (e.key === "End") { e.preventDefault(); seekTo(1); }
    else if (e.key === " " || e.key === "Enter") { e.preventDefault(); playBtn.click(); }
  });
})();
