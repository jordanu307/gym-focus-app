// How Spotter works, for anyone. It opens from Settings, from "How it works" next to Next time, and at ./?how for the website.
// Two rules for this page: everything on it is true, and it never gives the exact numbers (thresholds, percents, weights of
// each part). Those are in lib/grade.js, lib/strength.js and exerciseTarget in lib/stats.js. If they change, check the words here.
import { useEffect } from "react";
import { Screen } from "../components/Sheet.jsx";
import Thumb from "../components/Thumb.jsx";
import MuscleMap from "../components/MuscleMap.jsx";
import { GradeRows, ScoreRing, TargetList } from "../components/Grade.jsx";
import { findExercise } from "../data/exercises.js";
import { trainedMuscles } from "../lib/muscles.js";

const part = (id, label, score) => ({ id, label, score });
const SCORE = { parts: [part("sets", "Sets", 92), part("weight", "Weight", 88), part("reps", "Reps", 95), part("time", "Time", 80), part("rest", "Rest", 71), part("progress", "Progress", 64)] };
const NEXT = { missed: [], next: [
  { exId: "bench-bb", text: "135 lb × 11", move: "reps" }, { exId: "squat-bb", text: "230 lb × 4", move: "weight" }, { exId: "curl-db", text: "25 lb × 10", move: "lighter" }] };
const DAY = ["squat-bb", "rdl", "leg-ext", "calf-raise"];
const done = (ids) => ({ exercises: ids.map((exId) => ({ exId, sets: [1, 2, 3].map(() => ({ type: "normal", done: true, weight: 100, reps: 8 })) })) });

const NEXT_RULES = [
  ["Reps first", "Beat your weakest set by one rep. 10+ means at least 10 on every set."],
  ["Then weight", "When every set reaches the top of your range, the weight goes up a little."],
  ["Only when it fits", "If the next weight is a big jump, you add reps until you’re ready for it."],
  ["Lighter when you need it", "After bad sessions in a row, or one that was too much, you ease off and build back up."],
  ["Parts you missed", "You get one exercise to add, or to swap in if that muscle already had enough that week."],
  ["Slower under 18", "Under 18, or without your birthday, weight goes up slower and in small steps. Have a coach check your form."],
];
const STUDIES = [
  ["ACSM lifting guidelines, 2026", "https://acsm.org/resistance-training-guidelines-update-2026/"],
  ["When to add weight, 2009", "https://pubmed.ncbi.nlm.nih.gov/19204579/"],
  ["More reps or more weight, 2022", "https://pmc.ncbi.nlm.nih.gov/articles/PMC9528903"],
  ["Which reps work, 2021", "https://pmc.ncbi.nlm.nih.gov/articles/PMC7927075/"],
  ["Sets in one workout, 2025", "https://sportrxiv.org/index.php/server/preprint/view/537"],
  ["Exercise order, 2021", "https://pubmed.ncbi.nlm.nih.gov/32077380/"],
  ["Young lifters, 2009", "https://pubmed.ncbi.nlm.nih.gov/19620931/"],
  ["Rest and muscle growth, 2024", "https://pubmed.ncbi.nlm.nih.gov/39205815/"],
  ["Rest on bench press, 2007", "https://pubmed.ncbi.nlm.nih.gov/17237951/"],
  ["Longer runs and injuries, 2025", "https://pmc.ncbi.nlm.nih.gov/articles/PMC12421110"],
];

const Part = ({ id, title, children }) => <section className="band works" id={"works-" + id}><h2>{title}</h2>{children}</section>;

export default function HowItWorks({ onBack, at, alone = false }) {
  useEffect(() => { if (at) document.getElementById("works-" + at)?.scrollIntoView({ block: "start" }); }, [at]);
  const legs = trainedMuscles([done(DAY)], findExercise);
  return <Screen title="How Spotter works" className={alone ? "alone" : ""} onBack={onBack}>
    <section className="works works-top"><p>What each part of Spotter looks at, and why. The exact math is our own.</p></section>

    <Part id="score" title="Workout score">
      <div className="works-score"><ScoreRing score={84} size={120} /><GradeRows g={SCORE} /></div>
      <p>Every workout gets one number from 0 to 100, from your sets, weight, reps, time, rest and progress.</p>
      <p>It compares you with your own past workouts, never with other people. One perfect set won’t score high, because doing enough counts too.</p>
      <p>If you tap your sets late, Spotter evens that out.</p>
    </Part>

    <Part id="next" title="Next time">
      <TargetList g={NEXT} find={findExercise} />
      <dl>{NEXT_RULES.map(([name, line]) => <div key={name}><dt>{name}</dt><dd>{line}</dd></div>)}</dl>
    </Part>

    <Part id="strength" title="Strength score">
      <div className="works-body"><MuscleMap regions={legs.regions} label="Legs lit up on a body" /></div>
      <p>Your best recent sets for each muscle, next to a very strong lifter of your size, sex and age.</p>
      <p>It builds up over many workouts, so one big day won’t fill it. It needs your body weight, which stays on your phone.</p>
    </Part>

    <Part id="today" title="Today’s workout">
      <div className="works-row">{DAY.map((id) => <Thumb key={id} e={findExercise(id)} size={62} />)}</div>
      <p>It follows your plan. Big lifts come first, and Pick for me trains each big muscle about twice a week.</p>
      <p>Push and pull days finish one muscle before the next. Muscles grow about the same in any order, but you get strongest at what you do first, so some weeks start with a different muscle.</p>
      <p>Pick a muscle instead, and every exercise is for that muscle.</p>
      <p>If you’re sore there or trained it yesterday, you get a lighter version. If something hurts, you don’t get one.</p>
    </Part>

    <Part id="rest" title="Rest timer">
      <p>Big, heavy lifts get longer rests than small ones. You get a little more after a hard set and late in a long workout. Change any of them and Spotter remembers.</p>
    </Part>

    <Part id="video" title="Timelapse">
      <p>Spotter films while you log and makes a short video on your phone. It stays there unless you share it.</p>
    </Part>

    <Part id="leaders" title="Leaderboard">
      <p>Your points come from your best workout of the day, for a few days each week. Training well beats training all day.</p>
    </Part>

    <Part id="research" title="The research">
      <p>Spotter’s advice starts from studies like these. We picked the exact steps ourselves.</p>
      <ul className="works-links">{STUDIES.map(([name, url]) => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer">{name}</a></li>)}</ul>
      <p className="muted small">Spotter gives general training tips, not medical advice. If something hurts, stop, and see a doctor if it doesn’t go away.</p>
    </Part>
  </Screen>;
}
