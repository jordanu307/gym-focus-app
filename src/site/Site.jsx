import { useEffect, useRef, useState } from "react";
import { Logo } from "../components/icons.jsx";
import { BodyMuscles } from "../components/MusclePicker.jsx";
import { GROUPS, groupColor, groupLabel } from "../data/groups.js";
import { EXERCISES, fullName } from "../data/exercises.js";
import { matches, recommend } from "../lib/filter.js";
import { movePicture } from "../lib/pictures.js";
import { fmtClock } from "../lib/stats.js";
import { useNow } from "../lib/time.js";
import LivePhone from "./LivePhone.jsx";
import { QR } from "./qr.js";

const APP = "./", DEMO = "./?demo", CODE = "https://github.com/jordanu307/gym-focus-app";
const Open = () => <a className="btn big" href={APP}>Open Spotter</a>;

export default function Site() {
  return <>
    <header className="top"><Logo size={32} /><a className="btn small" href={APP}>Open Spotter</a></header>
    <main>
      <section className="hero-band"><div className="wide hero-grid">
        <div>
          <h1>The workout tracker that films you</h1>
          <p>Lean your phone on something and lift. Tap to log each set. At the end you get a score and a video of the whole workout, up to 15 seconds long.</p>
          <div className="go-row"><Open /><a className="btn big ghost" href={DEMO}>Try the demo</a></div>
          <p className="fine">Free. No ads. No account needed.</p>
        </div>
        <figure><LivePhone /><figcaption>Go ahead, tap Log. It works.</figcaption></figure>
      </div></section>
      <Strip />
      <Dim />
      <Muscles />
      <RealApp />
      <Safe />
      <Install />
      <Questions />
      <section className="last-band"><div className="wide"><h2>Next workout, prop it up</h2><div className="go-row"><Open /><a className="btn big ghost" href={DEMO}>Try the demo</a></div></div></section>
    </main>
    <footer className="wide foot"><Logo size={26} /><p>Made by a student who lifts.</p><nav aria-label="More"><a href="./privacy.html">Privacy</a><a href="./terms.html">Terms</a><a href={CODE}>Code</a></nav></footer>
  </>;
}

// ---------- The app, from planning to competing ----------
const PAGES = [
  ["plan", "Plan", "Pick your own split, or have a workout made from what’s rested."],
  ["lift", "Lift", "Last time’s weight and reps are already there. Tick the set and rest starts."],
  ["finish", "Finish", "Every workout gets a score, your records and the video."],
  ["improve", "Improve", "See what you train, what you skip and how each lift is moving."],
  ["compete", "Compete", "A weekly board with your friends. Props and comments too."],
];
const Strip = () => <section className="strip"><h2 className="wide">From the first set to the leaderboard</h2>
  <ol tabIndex={0} aria-label="Pages of the app">{PAGES.map(([id, title, text]) => <li key={id}><img src={`./site/${id}.webp`} width="520" height="1040" alt={`Spotter’s ${title.toLowerCase()} page`} loading="lazy" /><h3>{title}</h3><p>{text}</p></li>)}</ol></section>;

// ---------- Dimming ----------
function Dim() {
  const [light, set] = useState(100), now = useNow(1000), [since] = useState(() => Date.now() - 1934e3);
  return <section className="dim-band" style={{ "--light": light / 100 }}><div className="wide">
    <img src="./site/lifter.webp" width="1100" height="1100" alt="" loading="lazy" />
    <div className="dim-words">
      <h2>The screen goes black. The camera keeps going.</h2>
      <p>A bright screen for an hour is hard on a battery. Spotter dims itself while you lift, all the way to black if you want, and films the whole time. Tap anywhere to wake it up.</p>
      <label><span>Drag to dim</span><input type="range" className="slider" min="0" max="100" value={light} onChange={(e) => set(+e.target.value)} /></label>
      <p className="fine">Phones with an OLED screen switch black pixels off completely.</p>
    </div>
    <p className="dim-clock" aria-hidden="true"><span>Filming</span><b>{fmtClock(now - since)}</b></p>
  </div></section>;
}

// ---------- Exercises ----------
function Muscles() {
  const [group, pick] = useState("chest");
  const all = EXERCISES.filter((e) => matches(e, { groups: [group] })), best = recommend(EXERCISES, { groups: [group] }, { most: 6 });
  return <section className="wide muscles">
    <div><h2>{EXERCISES.length} exercises, all in 3D</h2><p>Tap a muscle. In the app, every picture opens into a model you can spin around, with the working muscle lit up.</p>
      <BodyMuscles value={[group]} onTap={pick} />
      <div className="group-chips" role="group" aria-label="Muscles">{GROUPS.filter((g) => g.id !== "cardio").map((g) => <button key={g.id} className={groupColor(g.id)} aria-pressed={group === g.id} onClick={() => pick(g.id)}><i aria-hidden="true" />{groupLabel(g.id)}</button>)}</div></div>
    <div aria-live="polite"><h3>{all.length} for {groupLabel(group).toLowerCase()}. Start with these:</h3>
      <ul>{best.map(({ e }) => <li key={e.id}><img src={movePicture(e)} width="192" height="192" alt="" /><b>{fullName(e)}</b></li>)}</ul></div>
  </section>;
}

// ---------- The real app in a phone ----------
function RealApp() {
  const [on, start] = useState(false), [ready, open] = useState(false), frame = useRef(null);
  // Keep the picture up until the app has drawn its first page.
  useEffect(() => {
    if (!on || ready) return;
    const t = setInterval(() => { if (frame.current?.contentDocument?.querySelector(".logo")) { open(true); frame.current.focus(); } }, 200);
    return () => clearInterval(t);
  }, [on, ready]);
  return <section className="real-band"><div className="wide">
    <div><h2>Try all of it right here</h2><p>This is the real app with made-up workouts in it. Start a workout and tap around.</p>
      <a className="btn accent big only-small" href={DEMO}>Open the demo</a></div>
    <div className="phone only-big">{on && <iframe ref={frame} src={DEMO} title="Spotter demo" allow="fullscreen" />}
      {!ready && <div className="cover-up"><img src="./site/plan.webp" alt="" loading="lazy" /><button className="btn accent big" disabled={on} onClick={() => start(true)}>{on ? "Starting…" : "Start the demo"}</button></div>}</div>
  </div></section>;
}

// ---------- Privacy, in plain facts ----------
const FACTS = [
  ["Videos stay on your phone", "A copy only goes online if you turn that on for a workout. Friends can watch it for 7 days."],
  ["You pick who sees you", "Only friends you accept see your workouts. You can block and report anyone."],
  ["Nothing is for sale", "No ads, no trackers, and your information isn’t sold."],
  ["No password to steal", "You sign in with Google, so Spotter never sees one."],
  ["Leave whenever", "Delete your account or erase everything on your phone, each with one button."],
  ["Look inside", "The code is public. Anyone can check that all of this is true."],
];
const Safe = () => <section className="wide safe"><h2>Your workouts are your business</h2>
  <dl>{FACTS.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl><p><a href="./privacy.html">Read the whole privacy page</a></p></section>;

// ---------- Getting it on a phone ----------
const Install = () => <section className="wide install">
  <div><h2>Put it on your phone</h2><p>There’s nothing to download. Open Spotter in your browser and add it to your home screen. It opens full screen, like any other app.</p>
    <div className="phones">
      <div><h3>iPhone</h3><ol><li>Open Spotter in Safari</li><li>Tap Share</li><li>Tap Add to Home Screen</li></ol></div>
      <div><h3>Android</h3><ol><li>Open Spotter in Chrome</li><li>Tap the three dots</li><li>Tap Add to Home screen</li></ol></div>
    </div></div>
  <figure className="only-big"><svg viewBox={`-2 -2 ${QR.size + 4} ${QR.size + 4}`} role="img" aria-label="QR code that opens Spotter"><path d={QR.path} /></svg><figcaption>Point your phone’s camera here</figcaption></figure>
</section>;

// ---------- Questions ----------
const ASKED = [
  ["Is it really free?", "Yes. No ads, nothing to buy, no trial."],
  ["Do I need an account?", "No. Everything works on your phone without one. Sign in with Google if you want friends, or a copy of your workouts and routines for your next phone. Accounts are for ages 13 and up."],
  ["How much space do the videos take?", "About 5 MB for each workout, whether you train for 20 minutes or 2 hours. While you’re filming it can use up to 30 MB."],
  ["What if I switch to another app while filming?", "Phones turn the camera off for apps you’re not looking at. Filming picks up again when you come back, and your sets are safe either way."],
  ["Can it count my reps?", "No. I tried that and it got too many wrong in a real gym, so you tap to log instead."],
  ["Is this medical advice?", "No. Spotter is a log. If you’re hurt or have a health condition, talk to a doctor first."],
];
const Questions = () => <section className="wide asked"><h2>Good questions</h2><div>{ASKED.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>;
