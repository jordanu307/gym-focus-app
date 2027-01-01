// Two sample friends with a workout each, only in the demo (?demo). Same people as the demo leaderboard (friends.js).
const DAY = 864e5;
const row = (id, owner, title, ago, mins, grade, lifts) => {
  const startedAt = Date.now() - ago - mins * 6e4, every = (mins * 6e4) / (lifts.reduce((n, [, sets]) => n + sets.length, 0) + 1);
  let t = startedAt;
  return { user_id: owner, id, grade, video_key: null, video_expires_at: null, data: { title, startedAt, endedAt: startedAt + mins * 6e4, unit: "lb",
    exercises: lifts.map(([exId, sets], i) => ({ key: "k" + i, exId, restSec: 120, sets: sets.map(([weight, reps], j) => ({ key: `k${i}s${j}`, type: "normal", weight, reps, done: true, doneAt: Math.round((t += every)) })) })) } };
};
export const demoSocial = () => ({
  loaded: true,
  friends: [{ id: "f1", name: "Maya", username: "maya.squats", avatar: null }, { id: "f2", name: "Theo", username: "theo_lifts", avatar: null }],
  workouts: [
    row("demo-maya", "f1", "Glutes and legs", 1.6 * DAY, 52, 84, [["hip-thrust", [[185, 8], [185, 8], [185, 7]]], ["split-squat", [[35, 10], [35, 10], [35, 9]]], ["leg-curl", [[80, 12], [80, 12], [80, 11]]], ["lunge-db", [[30, 12], [30, 12]]]]),
    row("demo-theo", "f2", "Back and biceps", 3.4 * DAY, 47, 79, [["lat-pulldown", [[150, 10], [150, 9], [150, 8]]], ["row-db", [[80, 10], [80, 9], [80, 9]]], ["curl-db", [[35, 10], [35, 9], [35, 8]]]]),
  ],
});
