// "How it works" for the Next time suggestions. The formula itself is exerciseTarget in lib/stats.js: if you change one,
// change the other.
import { useState } from "react";
import Sheet from "./Sheet.jsx";
import { useStore } from "../lib/store.js";
import { metricsOf, parseMetrics } from "../lib/stats.js";

const RULES = [
  ["Reps first", "Beat your weakest set by one rep. 10+ means at least 10 on every set."],
  ["Then weight", "When every set hits the top of your range, usually 12, the weight goes up by 2.5 to 5%."],
  ["Only when it fits", "If the next weight is a big jump, you add reps until you’re ready for it."],
  ["Lighter when you need it", "Two worse sessions in a row, or one that was too much, takes 10% off."],
  ["About 10 sets a week", "Missed part of a muscle? Under 10 sets for it that week, Spotter adds an exercise. Over that, it swaps one in."],
  ["Cardio by 10%", "Your next one is never more than 10% longer, or one minute for short ones."],
];
const YOUNG = ["Two good days first", "Under 18, or without your birthday, the weight only goes up after two good days, and never by more than 10%. Ask a coach to check your form."];
const STUDIES = [
  ["ACSM lifting guidelines, 2026", "https://acsm.org/resistance-training-guidelines-update-2026/"],
  ["When to add weight, 2009", "https://pubmed.ncbi.nlm.nih.gov/19204579/"],
  ["More reps or more weight, 2022", "https://pmc.ncbi.nlm.nih.gov/articles/PMC9528903"],
  ["Which reps work, 2021", "https://pmc.ncbi.nlm.nih.gov/articles/PMC7927075/"],
  ["Sets in one workout, 2025", "https://sportrxiv.org/index.php/server/preprint/view/537"],
  ["Young lifters, 2009", "https://pubmed.ncbi.nlm.nih.gov/19620931/"],
  ["Longer runs and injuries, 2025", "https://pmc.ncbi.nlm.nih.gov/articles/PMC12421110"],
];

export default function HowNext() {
  const [open, setOpen] = useState(false);
  const profile = useStore((s) => s.profile), { age } = parseMetrics(metricsOf(profile));
  return <>
    <button className="how-btn" onClick={() => setOpen(true)}>How it works</button>
    {open && <Sheet title="How Next time works" onClose={() => setOpen(false)}>
      <ul className="how-rules">{(age >= 18 ? RULES : [...RULES, YOUNG]).map(([name, line]) => <li key={name}><b>{name}</b><p>{line}</p></li>)}</ul>
      <h3 className="how-h">The research</h3>
      <ul className="how-links">{STUDIES.map(([name, url]) => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer">{name}</a></li>)}</ul>
      <p className="muted small">The studies give the ranges. Spotter picked the exact steps. Stop if something hurts, and see a doctor if it doesn’t go away.</p>
    </Sheet>}
  </>;
}
