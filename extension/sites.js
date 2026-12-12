// Sites Safi can be turned on for beyond YouTube. These are OFF by default and
// only run after the user grants host access for the site in the popup. Each
// entry is a set of match patterns that mirror the shipped content_scripts so
// the same scripts can be registered for that origin on demand.
//
// EXPERIMENTAL: capture needs a MediaSource-based player (an MSE <video>), the
// same path YouTube uses. Players that hand the <video> a plain progressive
// file (a bare .mp4 src) are not readable this way and Safi will show its
// usual "couldn't capture" message there. These entries are not verified on the
// live sites; see docs/MULTI-SITE.md.

export const OPTIONAL_SITES = [
  {
    id: "facebook",
    label: "site_facebook",
    matches: ["https://www.facebook.com/*", "https://web.facebook.com/*", "https://m.facebook.com/*"],
  },
  {
    id: "instagram",
    label: "site_instagram",
    matches: ["https://www.instagram.com/*"],
  },
  {
    id: "tiktok",
    label: "site_tiktok",
    matches: ["https://www.tiktok.com/*"],
  },
  {
    id: "x",
    label: "site_x",
    matches: ["https://x.com/*", "https://twitter.com/*"],
  },
  {
    id: "vimeo",
    label: "site_vimeo",
    matches: ["https://vimeo.com/*", "https://player.vimeo.com/*"],
  },
  {
    id: "dailymotion",
    label: "site_dailymotion",
    matches: ["https://www.dailymotion.com/*", "https://geo.dailymotion.com/*"],
  },
];

// The origins a site covers, for chrome.permissions.request / contains.
export function originsOf(site) {
  return site.matches.map((m) => m.replace(/\/\*$/, "/") + "*");
}

// The content-script groups the shipped manifest declares, keyed so we can
// re-register the same code for an opted-in site. Kept in sync with
// manifest.json by tests/unit/sites.test.mjs.
export const SCRIPT_GROUPS = [
  { id: "main", js: ["capture.js", "intent.js"], world: "MAIN", css: [] },
  { id: "content", js: ["content.bundle.js"], world: "ISOLATED", css: ["content.css"] },
];
