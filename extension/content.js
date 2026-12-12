// Safi content script (isolated world). Manifest V3 content scripts cannot
// be ES modules, so tools/build-content.mjs bundles this entry and its imports
// into content.bundle.js. Everything runs in the content-script world, with
// access to chrome.* and the page's DOM but not to the page's JavaScript.

import { loadSettings } from "./settings.js";

(() => {
  if (window.__safiLoaded) return;
  window.__safiLoaded = true;
  // Until it hears that the user turned Safi on, the page-world capture
  // keeps no audio. Tell it the stored answer as soon as storage has it, before
  // the player's first audio; main.js says it again once loaded, and keeps
  // saying it.
  loadSettings().then(({ consented }) => {
    window.postMessage({ safi: "control", type: "consent", consented: consented === true }, "*");
  }, () => {});
  import("./main.js").catch((error) => console.error("[safi] failed to load", error));
})();
