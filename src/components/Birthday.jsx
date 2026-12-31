// Month, day and year, with nothing filled in. Used by the welcome questions and before the first sign-in.
import "./birthday.css";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const thisYear = new Date().getFullYear();
export default function Birthday({ value: b, change }) {
  const on = (key) => (e) => change({ ...b, [key]: e.target.value });
  return <div className="born">
    <label>Month<select value={b.month || ""} onChange={on("month")}><option value="" disabled>Month</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></label>
    <label>Day<select value={b.day || ""} onChange={on("day")}><option value="" disabled>Day</option>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>
    <label>Year<select value={b.year || ""} onChange={on("year")}><option value="" disabled>Year</option>{Array.from({ length: 100 }, (_, i) => <option key={i} value={thisYear - i}>{thisYear - i}</option>)}</select></label>
  </div>;
}
