// Supersets: exercises that share a letter are done back to back, with the rest after the last one.
export const letters = "ABCDEFGH";
export const groupOf = (exercises, ex) => (ex.superset ? exercises.filter((x) => x.superset === ex.superset) : [ex]);

// After ticking a set: where to go next, and whether to rest first.
export function afterSet(exercises, ex) {
  const group = groupOf(exercises, ex), at = group.findIndex((x) => x.key === ex.key);
  if (group.length < 2) return { rest: true, next: null };
  const open = (x) => x.sets.some((s) => !s.done);
  const later = group.slice(at + 1).find(open);
  if (later) return { rest: false, next: later.key };
  return { rest: true, next: group.find(open)?.key ?? null };
}

// Link or unlink exercises. A superset of one isn't a superset.
export function linkSuperset(exercises, key, others) {
  const mine = exercises.find((x) => x.key === key).superset, keys = new Set([key, ...others]);
  const used = new Set(exercises.filter((x) => !keys.has(x.key) && x.superset !== mine).map((x) => x.superset).filter(Boolean));
  const letter = mine && !used.has(mine) ? mine : [...letters].find((l) => !used.has(l));
  const out = exercises.map((x) => (others.length && keys.has(x.key) ? { ...x, superset: letter } : x.superset === mine || keys.has(x.key) ? strip(x) : x));
  return out.map((x) => (x.superset && out.filter((y) => y.superset === x.superset).length < 2 ? strip(x) : x));
}
const strip = ({ superset, ...x }) => x;
