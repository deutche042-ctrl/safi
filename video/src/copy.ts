// Bilingual copy for the promo video. Silent (no audio track).

export type Lang = "ar" | "en";

export const COPY = {
  ar: {
    brand: "صافي",
    tagline: "أزل الموسيقى… على جهازك وحده",
    headline: ["الفيديو مليء", "بالموسيقى"],
    sub: "تريد المعلومة، لا الألحان",
    steps: [
      { n: "١", title: "يقرأ الصوت", body: "من مشغّل الفيديو" },
      { n: "٢", title: "يفصل الغناء", body: "عن الموسيقى" },
      { n: "٣", title: "يشغّل النقي", body: "فورًا" },
    ],
    resultTitle: "النتيجة",
    resultSub: "الغناء وحده، بلا موسيقى",
    privacy: ["بلا سيرفر", "بلا حساب", "بلا تتبّع"],
    cta: "حمّل صافي مجانًا",
    ctaSub: "كروم · فايرفوكس · أندرويد",
    ctaFoot: "صدقة جارية",
  },
  en: {
    brand: "Safi",
    tagline: "Strip the music — on your device alone",
    headline: ["The video is full", "of music"],
    sub: "You want the message, not the melodies",
    steps: [
      { n: "1", title: "Reads the audio", body: "from the player" },
      { n: "2", title: "Separates the voice", body: "from the music" },
      { n: "3", title: "Plays clean audio", body: "instantly" },
    ],
    resultTitle: "The result",
    resultSub: "the voice alone, no music",
    privacy: ["No server", "No account", "No tracking"],
    cta: "Download Safi free",
    ctaSub: "Chrome · Firefox · Android",
    ctaFoot: "Sadaqah jariyah",
  },
};

export const COLORS = {
  ink: "#12332c",
  inkDeep: "#0b1f1a",
  paper: "#f3ecdd",
  paper2: "#ece2cd",
  mint: "#8fd3bf",
  mintDeep: "#2f8f74",
};
