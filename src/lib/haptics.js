// Feedback you can feel and hear, without any library.
// Android: the Vibration API. iPhone: Safari has no Vibration API, but toggling a hidden switch
// control (<input type="checkbox" switch>) makes the phone tick. That works from iOS 17.4 up to
// iOS 26.4 and only inside a tap; Apple turned it off in 26.5, so on newer iPhones taps are silent.
import { getState } from "./store.js";

let label = null;
const on = () => getState().profile.haptics !== false;

export function haptic(kind = "tap") {
  if (!on()) return;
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

// Three rising notes when rest is over. On iPhone this follows the ring/silent switch.
export function chime() {
  if (!on() || !ctx) return;
  try {
    if (navigator.audioSession) navigator.audioSession.type = "transient";
    [[660, 0], [880, 0.18], [1175, 0.36]].forEach(([f, d]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + d);
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + d + 0.3);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + d);
      o.stop(ctx.currentTime + d + 0.32);
    });
  } catch { /* no audio */ }
}
