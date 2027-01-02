// How far each wrist, forearm and ankle is from where a real one can go. Angles in degrees.
import { Euler, Quaternion } from "three";
import { armFacing } from "../src/form/athlete.js";
import { modelTarget } from "../src/form/stage.js";
import { v } from "../src/form/poses.js";

const DEG = 180 / Math.PI, UP = v(0, 1, 0), FRONT = v(0, 0, 1);
const flat = (d, y) => d.clone().addScaledVector(y, -d.dot(y));
const between = (a, b) => a.angleTo(b) * DEG;

// twist: 0 is a palm facing the biceps side (underhand), 90 is thumbs up (hammer), 180 is overhand. Below 0 or above 180
// would need the forearm to turn the wrong way round. elbow: 0 is straight. ext: how far the hand bends back at the wrist
// (negative: toward the palm). dev: how far it tips toward the thumb (negative: the little finger).
export function wristOf(limb, curl, pose) {
  const { s, shoulder, elbow, grip } = limb, fore = grip.clone().sub(elbow).normalize(), upper = shoulder.clone().sub(elbow).normalize();
  const bend = 180 - between(fore, upper), face = flat(armFacing(limb, curl, pose).lower, fore).normalize(), inner = face.clone().cross(fore).multiplyScalar(-s);
  let palm, fingers;
  if (limb.fingers) { fingers = limb.fingers.clone().normalize(); palm = flat(limb.palm, fingers).normalize(); }
  else { const axis = (limb.hold || limb.axis).clone().normalize(); palm = axis.clone().cross(fore).normalize(); fingers = palm.clone().cross(axis); }
  const thumb = fingers.clone().cross(palm).multiplyScalar(-s); // which way the thumb side points
  // Undo the wrist bend first, so a hand flat on the floor is read by its forearm.
  const ext = Math.asin(Math.max(-1, Math.min(1, -fingers.dot(flat(palm, fore).normalize())))) * DEG, side = flat(thumb, fore).normalize();
  const dev = Math.asin(Math.max(-1, Math.min(1, fingers.dot(side)))) * DEG;
  const square = fore.clone().cross(side).multiplyScalar(s).normalize(); // the palm with a straight wrist, from the thumb side
  let twist = Math.atan2(square.dot(inner), square.dot(face)) * DEG; if (twist < -90) twist += 360;
  return { elbow: bend, twist, ext, dev, off: between(fingers, fore) };
}

// point: how far the toes point away from the shin (0 is a foot flat under a straight shin, 90 in line with it, negative is
// toes pulled up). spin: how far the foot is turned from where the knee faces. tip: rolled onto its side.
export function ankleOf(limb, pose) {
  const { socket, knee, ankle, shoe: pitch = 0, yaw = 0, roll = 0, lying } = limb, shin = knee.clone().sub(ankle).normalize(), thigh = socket.clone().sub(knee).normalize();
  const q = new Quaternion().setFromEuler(new Euler(pitch, yaw, roll, lying ? "ZXY" : "YXZ")), toe = FRONT.clone().applyQuaternion(q), up = UP.clone().applyQuaternion(q);
  const kneeBend = 180 - between(thigh, shin.clone().negate());
  let front = flat(thigh.clone().negate(), shin);
  // A straight leg has no bend to read. Swing a hanging leg to where this one points and see where its knee faces.
  const body = pose.orientation ? FRONT.clone().applyQuaternion(pose.orientation) : (pose.front || FRONT).clone(), down = (pose.orientation ? UP.clone().applyQuaternion(pose.orientation) : (pose.up || UP).clone()).negate();
  const hang = flat(body, down).normalize().applyQuaternion(new Quaternion().setFromUnitVectors(down, ankle.clone().sub(socket).normalize())), k = Math.min(1, Math.max(0, (kneeBend - 12) / 20));
  front = (front.length() > 1e-6 ? front.normalize() : front).multiplyScalar(k).addScaledVector(flat(hang, shin).normalize(), 1 - k).normalize();
  const side = front.clone().cross(shin);
  const point = Math.atan2(-toe.dot(shin), toe.dot(front)) * DEG, flatToe = flat(toe, shin);
  const spin = flatToe.length() > .2 ? Math.atan2(flatToe.dot(side), flatToe.dot(front)) * DEG : 0;
  return { knee: kneeBend, point, spin, sole: between(up, shin), toe: between(toe, front), tip: Math.asin(Math.max(-1, Math.min(1, up.dot(side)))) * DEG };
}
export const curls = (rig) => modelTarget(rig) === "curl";
