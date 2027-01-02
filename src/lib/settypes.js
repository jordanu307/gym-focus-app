// Every kind of set in one place. To add one, add it here: the picker, the saved data and the math all read this list.
//   label   what shows instead of the set's number
//   how     plain words for people who haven't heard of it
//   alike   false when its weight or reps can't be compared with a normal set, so targets skip it
//   record  false when it can't break a record
//   share   how much of the weight before it, for sets that are meant to be lighter
export const SET_TYPES = [
  { id: "normal", label: "", name: "Normal set", how: "A regular set." },
  { id: "warmup", label: "W", name: "Warm-up set", how: "Light and easy. Doesn’t count toward volume or records.", record: false },
  { id: "failure", label: "F", name: "To failure", how: "Keep going until you can’t finish another rep." },
  { id: "drop", label: "D", name: "Drop set", how: "Lower the weight right after a set and keep going with no rest.", alike: false, share: 0.8 },
  { id: "restpause", label: "R", name: "Rest-pause", how: "Same weight. Rest about 15 seconds, then squeeze out a few more.", alike: false },
  { id: "backoff", label: "B", name: "Back-off set", how: "Take some weight off after your heavy sets and do more reps.", alike: false, share: 0.85 },
  { id: "pause", label: "P", name: "Pause reps", how: "Hold still for a second or two at the hardest part of each rep.", alike: false },
  { id: "slow", label: "S", name: "Slow reps", how: "Take 3 to 4 seconds to lower the weight each time.", alike: false },
  { id: "partial", label: "½", name: "Half reps", how: "Only part of the movement. Doesn’t count toward records.", alike: false, record: false },
];
const byId = new Map(SET_TYPES.map((t) => [t.id, t]));
export const setType = (id) => byId.get(id) || byId.get("normal");
export const cleanType = (id) => setType(id).id;
export const TYPE_LABEL = Object.fromEntries(SET_TYPES.map((t) => [t.id, t.label]));
export const TYPE_NAME = Object.fromEntries(SET_TYPES.map((t) => [t.id, t.name]));
// A set you'd do at your real working weight.
export const isMain = (type) => type === "normal" || type === "failure" || !type;

// The weight for a set that's meant to be lighter: 100 makes a drop set of 80. Rounded down to what a gym has.
export function lighter(weight, type, unit = "lb") {
  const { share } = setType(type);
  if (!share || !(weight > 0)) return weight;
  const inc = unit === "kg" || weight < 30 ? 2.5 : 5;
  return Math.max(Math.min(inc, weight), +(Math.floor((weight * share) / inc + 1e-6) * inc).toFixed(2));
}
