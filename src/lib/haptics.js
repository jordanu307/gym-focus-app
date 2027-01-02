// Feedback you can feel and hear, without any library.
// Android: the Vibration API. iPhone: Safari has no Vibration API, but toggling a hidden switch
// control (<input type="checkbox" switch>) makes the phone tick. That works from iOS 17.4 up to
// iOS 26.4 and only inside a tap; Apple turned it off in 26.5, so on newer iPhones taps are silent. The iPhone app uses the real thing.
import { getState } from "./store.js";
import { IN_APP, ask } from "./native.js";

let label = null;
const on = () => getState().profile.haptics !== false;

export function haptic(kind = "tap") {
  if (!on()) return;
  if (IN_APP) { ask("haptic", { kind }); return; }
  try {
    if (navigator.vibrate) {
      navigator.vibrate(kind === "success" ? [12, 70, 20] : kind === "alert" ? [250, 120, 250, 120, 400] : 10);
      return;
    }
    if (!label) {
      label = document.createElement("label");
      label.setAttribute("aria-hidden", "true");
      label.style.cssText = "position:fixed;left:-200px;top:0;width:1px;height:1px;opacity:0;pointer-events:none";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.setAttribute("switch", "");
      input.tabIndex = -1;
      label.appendChild(input);
      document.body.appendChild(label);
    }
    label.click();
    if (kind === "success") setTimeout(() => label.click(), 90);
  } catch { /* no haptics on this device */ }
}

// ---------- Sound ----------
let ctx = null;
export function unlockAudio() {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
  } catch { /* no audio */ }
}

// What you hear when rest is over: [frequency, start, length, wave]. On iPhone this follows the ring/silent switch.
export const SOUNDS = {
  chime: { label: "Chime", notes: [[660, 0, 0.32], [880, 0.18, 0.32], [1175, 0.36, 0.32]] },
  bell: { label: "Boxing bell", notes: [[830, 0, 0.9], [1245, 0, 0.7], [830, 0.32, 0.9], [1245, 0.32, 0.7], [830, 0.64, 1.1], [1245, 0.64, 0.8]] },
  beep: { label: "Beeps", notes: [[1000, 0, 0.12, "square"], [1000, 0.25, 0.12, "square"], [1000, 0.5, 0.3, "square"]] },
  whistle: { label: "Whistle", notes: [[1850, 0, 0.18], [2200, 0.12, 0.45]] },
  off: { label: "Off", notes: [] },
};
export function chime() {
  const { notes } = SOUNDS[getState().profile.sound] || SOUNDS.chime;
  if (!notes.length || !ctx) return;
  try {
    if (navigator.audioSession) navigator.audioSession.type = "transient";
    for (const [f, start, length, wave = "sine"] of notes) {
      const o = ctx.createOscillator(), g = ctx.createGain(), at = ctx.currentTime + start;
      o.type = wave;
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(wave === "square" ? 0.09 : 0.22, at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, at + length);
      o.connect(g).connect(ctx.destination);
      o.start(at);
      o.stop(at + length + 0.02);
    }
  } catch { /* no audio */ }
}
