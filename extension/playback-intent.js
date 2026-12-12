// Keeps the user's play/pause choice separate from Safi pausing the video
// while it waits for separated audio. Native events cover the player's
// controls; intent.js (page world) also reports a page's pause() call when the
// video was already paused by us.
//
// While Safi holds a video the user wants played, the video carries a
// mark: Firefox can stop this copy mid-hold, and the next copy (which goes on
// holding) or, once Safi is gone, the page's capture script (which
// reloads the page) then knows the pause is not the user's.

export class PlaybackIntent {
  constructor(video, onChange = () => {}) {
    this.video = video;
    this.onChange = onChange;
    this.held = video.dataset.safiPlaybackHeld === "1"; // by an earlier copy
    this.wantsPlay = this.held || (!video.paused && !video.ended);
    this.disposed = false;
    this._onIntent = (event) => {
      if (typeof event.detail?.playing === "boolean") this._record(event.detail.playing);
    };
    this._onPlay = () => {
      // Events are queued: a play event can arrive after we paused again.
      if (!video.paused) this._record(true);
    };
    this._onPause = () => {
      if (video.paused && !this.held) this._record(false);
    };
    video.addEventListener("safi:playback-intent", this._onIntent);
    video.addEventListener("play", this._onPlay);
    video.addEventListener("pause", this._onPause);
    video.dataset.safiPlaybackTrack = "1";
  }

  _record(playing) {
    if (this.disposed) return;
    const changed = this.wantsPlay !== playing;
    this.wantsPlay = playing;
    this._mark();
    if (this.held && !this.video.paused) this._command("pause");
    if (changed) this.onChange(playing);
  }

  _command(method) {
    // Marks the call as ours, so intent.js does not report it as the user's.
    this.video.dataset.safiPlaybackInternal = "1";
    try {
      this.video[method]()?.catch?.(() => {});
    } catch {
      // A detached or errored element: nothing to control.
    } finally {
      delete this.video.dataset.safiPlaybackInternal;
    }
  }

  _mark() {
    if (this.held && this.wantsPlay) this.video.dataset.safiPlaybackHeld = "1";
    else delete this.video.dataset.safiPlaybackHeld;
  }

  hold() {
    if (this.disposed) return;
    this.held = true;
    this._mark();
    this.video.dataset.safiPlaybackTrack = "1"; // in case the page removed it: intent.js needs it
    if (!this.video.paused) this._command("pause");
  }

  release() {
    if (this.disposed || !this.held) return;
    this.held = false;
    this._mark();
    if (this.wantsPlay && this.video.paused) this._command("play");
  }

  dispose({ restore = false } = {}) {
    if (this.disposed) return;
    this.disposed = true;
    this.video.removeEventListener("safi:playback-intent", this._onIntent);
    this.video.removeEventListener("play", this._onPlay);
    this.video.removeEventListener("pause", this._onPause);
    delete this.video.dataset.safiPlaybackTrack;
    const resume = restore && this.held && this.wantsPlay;
    this.held = false;
    this._mark();
    if (resume && this.video.paused) this._command("play");
  }
}
