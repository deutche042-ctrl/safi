import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig, Img, staticFile } from "remotion";
import { COLORS, COPY, Lang } from "./copy";

// ---------- helpers ----------
const ease = (frame: number, start: number, dur: number) =>
  interpolate(frame, [start, start + dur], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: (t) => 1 - Math.pow(1 - t, 3),
  });

const fadeInOut = (frame: number, inAt: number, outAt: number, len = 14) =>
  Math.min(ease(frame, inAt, len), 1 - ease(frame, outAt - len, len));

// The brand mark, animated with the three voice bars.
export const Mark: React.FC<{ size: number; color: string; progress: number }> = ({ size, color, progress }) => {
  const bars = [26, 42, 26];
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="34" stroke={color} strokeWidth={6.5} fill="none" opacity={0.45 * progress} />
      {bars.map((h, i) => {
        const grow = ease(progress * 60, i * 6, 20);
        const bh = h * grow;
        const y = 50 - bh / 2;
        return <rect key={i} x={31 + i * 15} y={y} width={8} height={bh} rx={4} fill={color} />;
      })}
    </svg>
  );
};

// An animated equalizer wave.
const Wave: React.FC<{ t: number; color: string; width: number; height: number; bars?: number; opacity?: number }> = ({
  t, color, width, height, bars = 48, opacity = 1,
}) => {
  const gap = 3;
  const bw = (width - (bars - 1) * gap) / bars;
  return (
    <svg width={width} height={height} style={{ opacity }}>
      {Array.from({ length: bars }).map((_, i) => {
        const amp = Math.abs(Math.sin(i * 0.6 + t * 0.12) * Math.cos(i * 0.23 - t * 0.07));
        const bh = 6 + amp * (height - 12);
        return <rect key={i} x={i * (bw + gap)} y={(height - bh) / 2} width={bw} height={bh} rx={bw / 2} fill={color} />;
      })}
    </svg>
  );
};

// ---------- Scene 1: intro ----------
export const Intro: React.FC<{ lang: Lang }> = ({ lang }) => {
  const frame = useCurrentFrame();
  const L = COPY[lang];
  const markIn = ease(frame, 0, 26);
  const nameIn = ease(frame, 12, 24);
  return (
    <AbsoluteFill style={{ background: COLORS.inkDeep, alignItems: "center", justifyContent: "center" }}>
      <div style={{ transform: `scale(${0.7 + 0.3 * markIn})`, opacity: markIn }}>
        <Mark size={190} color={COLORS.mint} progress={markIn} />
      </div>
      <div style={{ marginTop: 34, opacity: nameIn, transform: `translateY(${(1 - nameIn) * 20}px)` }}>
        <div style={{ fontSize: 96, fontWeight: 700, color: COLORS.paper, fontFamily: "Tajawal" }}>{L.brand}</div>
      </div>
      <div style={{ marginTop: 8, fontSize: 32, color: COLORS.mint, opacity: ease(frame, 24, 20), fontFamily: "Tajawal" }}>
        {L.tagline}
      </div>
    </AbsoluteFill>
  );
};

// ---------- Scene 2: problem ----------
export const Problem: React.FC<{ lang: Lang }> = ({ lang }) => {
  const frame = useCurrentFrame();
  const L = COPY[lang];
  const l1 = ease(frame, 0, 18);
  return (
    <AbsoluteFill style={{ background: COLORS.paper, justifyContent: "center", alignItems: "center" }}>
      <div style={{ textAlign: "center", fontFamily: "Tajawal", marginBottom: 40 }}>
        {L.headline.map((line, i) => (
          <div
            key={i}
            style={{
              fontSize: 84,
              fontWeight: 700,
              color: COLORS.ink,
              opacity: ease(frame, i * 8, 16),
              transform: `translateY(${(1 - ease(frame, i * 8, 16)) * 24}px)`,
              lineHeight: 1.15,
            }}
          >
            {line}
          </div>
        ))}
        <div style={{ fontSize: 30, color: COLORS.mintDeep, marginTop: 18, opacity: ease(frame, 24, 18) }}>{L.sub}</div>
      </div>
      <div style={{ opacity: ease(frame, 20, 20) }}>
        <Wave t={frame} color={COLORS.mintDeep} width={980} height={200} bars={60} opacity={0.55} />
      </div>
    </AbsoluteFill>
  );
};

// ---------- Scene 3: product (browser player) ----------
export const Product: React.FC<{ lang: Lang; image: string }> = ({ lang, image }) => {
  const frame = useCurrentFrame();
  const L = COPY[lang];
  const rise = ease(frame, 0, 26);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 30%, #1c4b41, ${COLORS.inkDeep} 75%)`, justifyContent: "center", alignItems: "center" }}>
      <div
        style={{
          opacity: rise,
          transform: `translateY(${(1 - rise) * 60}px) scale(${0.94 + 0.06 * rise})`,
          borderRadius: 18,
          overflow: "hidden",
          boxShadow: "0 60px 140px -40px rgba(0,0,0,.8)",
          width: 1040,
        }}
      >
        <Img src={staticFile(image)} style={{ width: "100%", display: "block" }} />
      </div>
      <div style={{ position: "absolute", bottom: 60, fontSize: 26, color: COLORS.mint, opacity: ease(frame, 20, 20), fontFamily: "Tajawal" }}>
        {lang === "ar" ? "زر صافي داخل المشغّل" : "The Safi button, inside the player"}
      </div>
    </AbsoluteFill>
  );
};

// ---------- Scene 4: steps ----------
export const Steps: React.FC<{ lang: Lang }> = ({ lang }) => {
  const frame = useCurrentFrame();
  const L = COPY[lang];
  const step = Math.min(2, Math.floor(frame / 40));
  return (
    <AbsoluteFill style={{ background: COLORS.ink, justifyContent: "center", alignItems: "center" }}>
      <div style={{ display: "flex", gap: 60 }}>
        {L.steps.map((s, i) => {
          const active = i === step;
          const appear = ease(frame, i * 6, 20);
          const col = active ? COLORS.mint : "rgba(243,236,221,0.35)";
          return (
            <div key={i} style={{ width: 300, textAlign: "center", fontFamily: "Tajawal", opacity: appear }}>
              <div
                style={{
                  width: 120, height: 120, borderRadius: "50%", margin: "0 auto 26px",
                  border: `4px solid ${col}`, display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 52, fontWeight: 700, color: col,
                  transform: `scale(${active ? 1.08 : 1})`,
                }}
              >
                {s.n}
              </div>
              <div style={{ fontSize: 30, fontWeight: 700, color: active ? COLORS.paper : "rgba(243,236,221,0.7)" }}>{s.title}</div>
              <div style={{ fontSize: 22, color: "rgba(243,236,221,0.55)", marginTop: 6 }}>{s.body}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ---------- Scene 5: phone / result ----------
export const Result: React.FC<{ lang: Lang }> = ({ lang }) => {
  const frame = useCurrentFrame();
  const L = COPY[lang];
  const rise = ease(frame, 0, 26);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 30% 20%, #16564a, ${COLORS.inkDeep} 72%)`, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 70 }}>
      <div style={{ opacity: rise, transform: `translateY(${(1 - rise) * 50}px)` }}>
        <Img src={staticFile("product-phone.png")} style={{ width: 520, borderRadius: 20, boxShadow: "0 50px 130px -30px rgba(0,0,0,.85)" }} />
      </div>
      <div style={{ fontFamily: "Tajawal", maxWidth: 520 }}>
        <div style={{ fontSize: 26, color: COLORS.mint, opacity: ease(frame, 12, 18) }}>{L.resultTitle}</div>
        <div style={{ fontSize: 76, fontWeight: 700, color: COLORS.paper, lineHeight: 1.12, opacity: ease(frame, 18, 18) }}>{L.resultSub}</div>
        <div style={{ display: "flex", gap: 16, marginTop: 34, flexWrap: "wrap" }}>
          {L.privacy.map((p, i) => (
            <div
              key={p}
              style={{
                fontSize: 22, padding: "10px 20px", borderRadius: 999,
                border: `1.5px solid ${COLORS.mint}`, color: COLORS.mint,
                opacity: ease(frame, 30 + i * 8, 16),
              }}
            >
              {p}
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------- Scene 6: outro ----------
export const Outro: React.FC<{ lang: Lang }> = ({ lang }) => {
  const frame = useCurrentFrame();
  const L = COPY[lang];
  const inA = ease(frame, 0, 22);
  return (
    <AbsoluteFill style={{ background: COLORS.inkDeep, alignItems: "center", justifyContent: "center", fontFamily: "Tajawal" }}>
      <div style={{ opacity: inA }}>
        <Mark size={140} color={COLORS.mint} progress={1} />
      </div>
      <div style={{ marginTop: 30, fontSize: 78, fontWeight: 700, color: COLORS.paper, opacity: ease(frame, 10, 20) }}>{L.cta}</div>
      <div style={{ marginTop: 12, fontSize: 34, color: COLORS.mint, opacity: ease(frame, 20, 18) }}>{L.ctaSub}</div>
      <div style={{ marginTop: 40, fontSize: 24, color: "rgba(243,236,221,0.55)", opacity: ease(frame, 30, 18) }}>{L.ctaFoot}</div>
    </AbsoluteFill>
  );
};
