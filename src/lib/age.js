// Accounts are for ages 13 and up. The birthday stays on this phone.
import { metricsOf } from "./stats.js";
export const ACCOUNT_AGE = 13;
export const birthdayOf = ({ year, month, day }) => {
  if (!year || !month || !day) return "";
  const d = new Date(+year, +month - 1, +day);
  return d.getDate() === +day && d <= new Date() ? [year, String(month).padStart(2, "0"), String(day).padStart(2, "0")].join("-") : "";
};
// "ok", "young", or "ask" when we don't know yet.
export function accountAge(profile, now = Date.now()) {
  const age = +metricsOf(profile, now).age;
  return !age ? "ask" : age < ACCOUNT_AGE ? "young" : "ok";
}
