import React from "react";
import { Composition, AbsoluteFill, Sequence, staticFile } from "remotion";
import { Intro, Problem, Product, Steps, Result, Outro } from "./scenes";
import { Lang } from "./copy";

// 24 fps. Scene lengths in frames.
const SEG = 84; // 3.5s each
const SCENES = [Intro, Problem, Product, Steps, Result, Outro];
const TOTAL = SEG * SCENES.length;

const Promo: React.FC<{ lang: Lang }> = ({ lang }) => {
  return (
    <AbsoluteFill style={{ fontFamily: "Tajawal, sans-serif", backgroundColor: "#0b1f1a" }}>
      {SCENES.map((Scene, i) => {
        const Comp = Scene as React.FC<any>;
        return (
          <Sequence key={i} from={i * SEG} durationInFrames={SEG}>
            {i === 2 ? <Comp lang={lang} image="product-player.png" /> : <Comp lang={lang} />}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

export const Root: React.FC = () => {
  return (
    <>
      <Composition id="PromoAr" component={Promo} durationInFrames={TOTAL} fps={24} width={1280} height={720} defaultProps={{ lang: "ar" }} />
      <Composition id="PromoEn" component={Promo} durationInFrames={TOTAL} fps={24} width={1280} height={720} defaultProps={{ lang: "en" }} />
      <Composition id="PromoArSquare" component={Promo} durationInFrames={TOTAL} fps={24} width={1080} height={1080} defaultProps={{ lang: "ar" }} />
      <Composition id="PromoEnSquare" component={Promo} durationInFrames={TOTAL} fps={24} width={1080} height={1080} defaultProps={{ lang: "en" }} />
    </>
  );
};
