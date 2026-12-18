import { timedTotals, timeParts, fmtMiles } from "../lib/stats.js";

// Show intervals separately from the running session clock, including mixed workouts.
export default function TimedTotals({ workout, live = false }) {
  const total = timedTotals(workout);
  if (!live && !total.seconds) return null;
  const { minutes, seconds } = timeParts(total.seconds);
  return <section className="timed-summary" aria-label="Timed sets">
    <h3>Timed sets</h3>
    <dl>
      <div><dt>Minutes</dt><dd>{minutes}</dd></div>
      <div><dt>Seconds</dt><dd>{seconds}</dd></div>
      <div><dt>Miles</dt><dd>{total.miles == null ? "—" : fmtMiles(total.miles)}</dd></div>
    </dl>
  </section>;
}
