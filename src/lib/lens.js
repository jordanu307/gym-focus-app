// Zoom for the timelapse camera. "0.5×" is a different lens on the phone (the ultra-wide one). Everything past
// that lens is done by cropping the picture, so it works on every phone and the saved photos match what you see.
export const MAX_ZOOM = 3;

// The round numbers on the zoom buttons.
export const zoomStops = (facing, wide) => (facing === "user" ? [1, 2] : wide ? [0.5, 1, 2, 3] : [1, 2, 3]);

export const clampZoom = (z, wide) => Math.min(MAX_ZOOM, Math.max(wide ? 0.5 : 1, z));

// Which lens to use, and how much to crop its picture. 0.8× is the wide lens cropped 1.6 times.
export const splitZoom = (z) => (z < 1 ? { base: 0.5, crop: z / 0.5 } : { base: 1, crop: z });

// After a pinch, land on a round number when you're close to one.
export const snapZoom = (z, stops) => stops.find((s) => Math.abs(z - s) <= s * 0.08) ?? Math.round(z * 10) / 10;

// The button that's lit: the biggest round number you've reached.
export const litStop = (z, stops) => [...stops].reverse().find((s) => z >= s - 0.001) ?? stops[0];

// The middle part of a vw × vh picture that fills a w × h photo at this crop, without stretching it.
export function cropBox(vw, vh, crop, w = vw, h = vh) {
  const scale = Math.max(w / vw, h / vh) * Math.max(1, crop);
  const sw = w / scale, sh = h / scale;
  return { x: (vw - sw) / 2, y: (vh - sh) / 2, w: sw, h: sh };
}

// Phones name their lenses. This finds the back ultra-wide one and skips the front one newer iPhones have.
export const findWideLens = (devices) => devices.find((d) => d.kind === "videoinput"
  && /ultra[ -]?wide|0[.,]5\s?[x×]/i.test(d.label) && !/front|facetime|user/i.test(d.label)) || null;
