// Heart rate from a Bluetooth chest strap or arm band, using the standard heart-rate service. It works in
// Chrome on Android and on computers. iPhone browsers don't offer Bluetooth, and an Apple Watch only shares
// its readings with App Store apps. Readings never leave this device.
import { useSyncExternalStore } from "react";
export const canUseSensor = () => typeof navigator !== "undefined" && !!navigator.bluetooth;

let state = { status: "off", name: "", bpm: null, at: 0, samples: [] }, device = null;
const listeners = new Set();
const set = (patch) => { state = { ...state, ...patch }; listeners.forEach((l) => l()); };
export const useHeart = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => state);

// The first bit of the first byte says whether the number takes one byte or two.
export const readBpm = (view) => (view.getUint8(0) & 1 ? view.getUint16(1, true) : view.getUint8(1));
export const heartSummary = (samples) => (samples.length ? { avg: Math.round(samples.reduce((a, b) => a + b, 0) / samples.length), max: Math.max(...samples) } : null);
export const takeHeart = () => { const out = heartSummary(state.samples); set({ samples: [] }); return out; };

function onReading(event) {
  const bpm = readBpm(event.target.value);
  if (bpm >= 25 && bpm <= 240) set({ bpm, at: Date.now(), samples: [...state.samples, bpm].slice(-20000) });
}
async function listen() {
  const server = await device.gatt.connect(), service = await server.getPrimaryService("heart_rate");
  const reading = await service.getCharacteristic("heart_rate_measurement");
  reading.addEventListener("characteristicvaluechanged", onReading);
  await reading.startNotifications();
  set({ status: "on", name: device.name || "Heart rate sensor" });
}
// Must run from a tap: the browser shows its own list of sensors to pick from. Returns a problem to show, or null.
export async function connectHeart() {
  if (!canUseSensor()) return "Needs Chrome on Android or a computer. iPhone browsers can’t use Bluetooth sensors.";
  try {
    device = await navigator.bluetooth.requestDevice({ filters: [{ services: ["heart_rate"] }] });
    set({ status: "connecting", samples: [] });
    device.addEventListener("gattserverdisconnected", () => { if (state.status === "on") { set({ status: "connecting", bpm: null }); listen().catch(() => set({ status: "off" })); } });
    await listen();
    return null;
  } catch (e) {
    set({ status: "off", bpm: null });
    return e.name === "NotFoundError" ? null : "Couldn’t connect. Check that the sensor is on and close by.";
  }
}
export function disconnectHeart() { set({ status: "off", bpm: null }); device?.gatt?.disconnect(); device = null; }
