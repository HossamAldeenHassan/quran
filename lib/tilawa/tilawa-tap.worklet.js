// AudioWorklet processor for Tilawa tasmie' mic tap.
// Same processor the Tilawa SDK registers ("tilawa-tap"), served as a
// real same-origin file because Android WebView (Capacitor APK) fails
// to load worklet modules from blob: URLs:
//   "Failed to load worklet module script: blob:https://localhost/..."
// js/worklet-fix.js redirects the SDK's blob addModule() call here.
registerProcessor("tilawa-tap", class extends AudioWorkletProcessor {
  process(inputs) { const c = inputs[0] && inputs[0][0]; if (c) this.port.postMessage(c.slice(0)); return true; }
});
