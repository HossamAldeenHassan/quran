/* Noor playback state machine (1.8.0) — pure, deterministic, testable.
   One session, one current load generation. Events from any other
   generation (stale src swap, preload, retry) are ignored; 'ended'
   is accepted exactly once per load and only from phase 'playing';
   pause during loading/advancing (src-swap artefacts) is ignored;
   toggle during loading is ignored instead of spawning retries. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.NoorPlayback = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function nextTarget(s) {
    if (s.repeat) return { action: 'repeat' };
    if (s.repeatLeft > 0) return { action: 'repeat-count', left: s.repeatLeft - 1 };
    if (s.rangeActive) {
      var rStart = Math.max(1, Math.min(s.ayahCount, s.rangeStart));
      var rEnd = Math.max(rStart, Math.min(s.ayahCount, s.rangeEnd));
      return { action: 'play', surah: s.surah,
               ayah: (s.ayah >= rEnd || s.ayah < rStart) ? rStart : s.ayah + 1 };
    }
    if (s.ayah < s.ayahCount) return { action: 'play', surah: s.surah, ayah: s.ayah + 1 };
    if (s.queue && s.queue.idx < s.queue.items.length - 1) {
      return { action: 'queue', idx: s.queue.idx + 1,
               surah: s.queue.items[s.queue.idx + 1], ayah: 1 };
    }
    return { action: 'stop' };
  }

  function createSession() {
    var gen = 0, phase = 'idle', endedFor = -1;
    return {
      begin: function () { gen += 1; phase = 'loading'; return gen; },
      currentGen: function () { return gen; },
      phase: function () { return phase; },
      markPlaying: function (g) {
        if (g !== gen || phase === 'advancing') return false;
        phase = 'playing'; return true;
      },
      markPaused: function (g) {
        if (g !== gen || phase !== 'playing') return false;
        phase = 'paused'; return true;
      },
      markError: function (g) {
        if (g !== gen) return false;
        phase = 'error'; return true;
      },
      markIdle: function () { phase = 'idle'; },
      acceptEnded: function (g) {
        if (g !== gen || phase !== 'playing' || endedFor === g) return false;
        endedFor = g; phase = 'advancing'; return true;
      },
      toggleAction: function (paused, hasError) {
        if (phase === 'loading' || phase === 'advancing') return 'ignore';
        if (!paused) return 'pause';
        return hasError ? 'retry' : 'resume';
      }
    };
  }

  return { nextTarget: nextTarget, createSession: createSession };
});
