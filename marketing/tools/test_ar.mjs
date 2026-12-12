import { Resvg } from '@resvg/resvg-js';
import { readFileSync, writeFileSync } from 'node:fs';
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="200" viewBox="0 0 600 200">
<rect width="600" height="200" fill="#10231f"/>
<text x="300" y="110" font-family="Tajawal" font-size="64" fill="#f5efe3" text-anchor="middle" direction="rtl">صافي — إزالة الموسيقى</text>
<text x="300" y="165" font-family="Tajawal" font-size="28" fill="#9fd8c8" text-anchor="middle">Safi · keeps the voices</text>
</svg>`;
const r = new Resvg(svg, { font: { fontFiles: ['marketing/fonts/Tajawal-Regular.ttf'], loadSystemFonts: false, defaultFontFamily: 'Tajawal' } });
writeFileSync('/tmp/ar_test.png', r.render().asPng());
console.log('ok');
