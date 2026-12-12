// Runs in the page's own JavaScript world at document_start, next to
// capture.js. While Safi holds a video paused for audio that is not ready,
// the page's own play()/pause() calls still express what the user wants
// (pause() on an already paused video fires no event), so they are reported
// to the content script as safi:playback-intent events.

(() => {
  if (window.__safiIntent) return;
  window.__safiIntent = true;
  const proto = HTMLMediaElement.prototype;
  for (const method of ["play", "pause"]) {
    const descriptor = Object.getOwnPropertyDescriptor(proto, method);
    const original = descriptor.value;
    Object.defineProperty(proto, method, {
      ...descriptor,
      value(...args) {
        const result = original.apply(this, args);
        if (this.dataset?.safiPlaybackTrack === "1" && this.dataset.safiPlaybackInternal !== "1") {
          this.dispatchEvent(new CustomEvent("safi:playback-intent", { detail: { playing: method === "play" } }));
        }
        return result;
      },
    });
  }
})();
