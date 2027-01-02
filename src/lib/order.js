// Changing the order of a list by dragging a row.
export function moveTo(list, from, to) {
  if (from === to || !list[from] || !list[to]) return list;
  const out = [...list];
  out.splice(to, 0, ...out.splice(from, 1));
  return out;
}
// Today's exercises in the order you dragged them into. Anything new since then goes at the end.
export function inOrder(exercises, order) {
  if (!order?.length) return exercises;
  const at = (x) => { const i = order.indexOf(x.exId); return i < 0 ? order.length : i; };
  return [...exercises].sort((a, b) => at(a) - at(b));
}
// Where the row you're dragging belongs now. tops and heights are the rows as they were when you picked it up, dy is how far
// your finger has moved. It changes places when its edge reaches the middle of the next row.
export function dropAt(tops, heights, from, dy) {
  const top = tops[from] + dy, bottom = top + heights[from];
  let to = from;
  while (to < tops.length - 1 && bottom > tops[to + 1] + heights[to + 1] / 2) to++;
  while (to > 0 && top < tops[to - 1] + heights[to - 1] / 2) to--;
  return to;
}
