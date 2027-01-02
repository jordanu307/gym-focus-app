import AskHost from "./components/Ask.jsx";
import { CheckProvider } from "./components/CheckIn.jsx";
import { Suspense, lazy, useEffect, useState } from "react";
import Home from "./screens/Home.jsx";
import WorkoutTab from "./screens/WorkoutTab.jsx";
import Profile from "./screens/Profile.jsx";
import ActiveWorkout from "./screens/ActiveWorkout.jsx";
import WorkoutDetail from "./screens/WorkoutDetail.jsx";
import EditWorkout from "./screens/EditWorkout.jsx";
import Activity from "./screens/Activity.jsx";
import Calendar from "./screens/Calendar.jsx";
import ExerciseDetail from "./screens/ExerciseDetail.jsx";
import Leaderboard from "./screens/Leaderboard.jsx";
import Goals from "./screens/Goals.jsx";
import Settings from "./screens/Settings.jsx";
import { ExercisesScreen } from "./components/ExercisePicker.jsx";
import FriendsScreen, { PersonScreen, FriendWorkoutScreen } from "./screens/Friends.jsx";
import { makePendingVideos } from "./lib/videos.js";
import AppUpdate from "./components/AppUpdate.jsx";
import LeftBehind from "./components/LeftBehind.jsx";
import { haptic } from "./lib/haptics.js";
import { copyOfWorkout, getState, startWorkout, training, updateProfile, useStore } from "./lib/store.js";
import { useAccount } from "./lib/account.js";
import { fmtClock, leftOpen } from "./lib/stats.js";
import NumberPad from "./components/NumberPad.jsx";
import RecoveryTab from "./screens/Recovery.jsx";
import { IconBody, IconHome, IconHomeFill, IconDumbbell, IconDumbbellFill, IconYou, IconYouFill } from "./components/icons.jsx";
import { WithBar } from "./components/Sheet.jsx";

const TABS = [
  { id: "home", label: "Home", Icon: IconHome, On: IconHomeFill },
  { id: "workout", label: "Workout", Icon: IconDumbbell, On: IconDumbbellFill },
  { id: "recovery", label: "Recovery", Icon: IconBody, On: IconBody },
  { id: "profile", label: "Profile", Icon: IconYou, On: IconYouFill },
];

const Welcome = lazy(() => import("./screens/Welcome.jsx"));
const HowItWorks = lazy(() => import("./screens/HowItWorks.jsx"));
const PREVIEW = new URLSearchParams(location.search).has("welcome"); // look at the welcome pages any time
const HOW = new URLSearchParams(location.search).has("how"); // "How Spotter works" by itself, linked from the website
const isNew = ({ profile: p, workouts, routines, active }) => !p.welcomed && !p.name && !p.coach && !workouts.length && !routines.length && !active;

// New people see the welcome pages first. Everyone else, and anyone signed in, goes straight to the app.
export default function Root() {
  const { ready, user, slotVersion } = useAccount();
  const [welcome, show] = useState(() => PREVIEW || isNew(getState())), [again, look] = useState(false);
  useEffect(() => { if (user && !getState().profile.welcomed) updateProfile({ welcomed: true }); }, [user]);
  // The sign-in pages again, on top of the app, so a workout or a timelapse underneath keeps going. Signing in closes them.
  useEffect(() => { if (user) look(false); }, [user?.id]);
  if (HOW) return <Suspense fallback={null}><HowItWorks alone onBack={() => (history.length > 1 ? history.back() : location.assign("./"))} /></Suspense>;
  if (!welcome || (user && !PREVIEW)) return <><App key={slotVersion} onSignInPage={() => look(true)} />{again && <Suspense fallback={null}><div className="again"><Welcome again onDone={() => look(false)} /></div></Suspense>}</>;
  const done = () => { if (PREVIEW) history.replaceState(null, "", location.pathname + location.search.replace(/[?&]welcome\b(=[^&]*)?/, "").replace(/^&/, "?")); show(false); };
  return <Suspense fallback={null}>{ready && <Welcome onDone={done} />}</Suspense>;
}

function App({ onSignInPage }) {
  const active = useStore((s) => s.active);
  const [replacement, replace] = useState(null);
  const [tab, setTab] = useState("home");
  const [open, setOpen] = useState(training(active) ? "active" : null); // "active" shows the live workout full screen
  const live = open === "active" && !!active;                  // the workout can end by itself (discarded, erased), so never trust `open` alone
  const [stack, setStack] = useState([]);                      // screens on top of the tabs: { type, id }
  const [, tick] = useState(0);

  const push = (type, id) => setStack((s) => [...s, { type, id }]);
  const pop = () => setStack((s) => s.slice(0, -1));
  const nav = {
    workout: (id) => push("workout", id),
    exercise: (id) => push("exercise", id),
    activity: () => push("activity"),
    calendar: () => push("calendar"),
    exercises: () => push("exercises"),
    leaderboard: () => push("leaderboard"),
    settings: () => push("settings"),
    signInPage: () => { setStack([]); onSignInPage(); },
    how: () => push("how"),
    goals: () => push("goals"),
    friends: () => push("friends"),
    person: (id) => push("person", id),
    friendWorkout: (owner, id) => push("fworkout", `${owner}/${id}`),
    edit: (id) => push("edit", id),
    copy: (w) => nav.start(copyOfWorkout(w)), // the same workout again, starting now
    start: (routine) => { haptic("success"); setStack([]); if (active) replace(routine); else startWorkout(routine); setOpen("active"); },
  };

  // The page for one thing on the stack.
  const pageOf = (s, key) => {
    if (s.type === "workout") return <WorkoutDetail key={key} id={s.id} fresh={s.fresh} onBack={pop} nav={nav} />;
    if (s.type === "edit") return <EditWorkout key={key} id={s.id} onBack={pop} />;
    if (s.type === "exercise") return <ExerciseDetail key={key} id={s.id} onBack={pop} nav={nav} />;
    if (s.type === "activity") return <Activity key={key} onBack={pop} nav={nav} />;
    if (s.type === "calendar") return <Calendar key={key} onBack={pop} nav={nav} />;
    if (s.type === "exercises") return <ExercisesScreen key={key} onBack={pop} onOpen={nav.exercise} />;
    if (s.type === "leaderboard") return <Leaderboard key={key} onBack={pop} nav={nav} />;
    if (s.type === "goals") return <Goals key={key} onBack={pop} onOpenActive={() => { setStack([]); setOpen("active"); }} />;
    if (s.type === "settings") return <Settings key={key} nav={nav} onBack={pop} />;
    if (s.type === "how") return <Suspense key={key} fallback={null}><HowItWorks onBack={pop} /></Suspense>;
    if (s.type === "friends") return <FriendsScreen key={key} onBack={pop} nav={nav} />;
    if (s.type === "person") return <PersonScreen key={key} id={s.id} onBack={pop} nav={nav} />;
    if (s.type === "fworkout") { const [owner, id] = s.id.split("/"); return <FriendWorkoutScreen key={key} owner={owner} id={id} onBack={pop} nav={nav} />; }
    return null;
  };

  // Finish any timelapse videos that weren't made yet (for example if the app was closed early).
  useEffect(() => { const t = setTimeout(makePendingVideos, 2500); return () => clearTimeout(t); }, []);
  useEffect(() => {
    if (!active || live) return;
    const id = setInterval(() => tick((n) => n + 1), 1000); // the strip's clock
    return () => clearInterval(id);
  }, [active, live]);

  useEffect(() => { window.scrollTo(0, 0); }, [tab]);
  useEffect(() => { if (!active) setOpen(null); }, [active]);

  return (
    <CheckProvider>
    <div className="app">
        {tab === "home" && <Home nav={nav} onOpenActive={() => setOpen("active")} onStart={() => setTab("workout")} />}
        {tab === "workout" && <WorkoutTab onReplace={r => { replace(r); setOpen("active"); }} onOpenActive={() => setOpen("active")} />}
        {tab === "recovery" && <RecoveryTab />}
        {tab === "profile" && <Profile nav={nav} />}

      {stack.map((s, i) => {
        const key = i + s.type + (s.id || ""), page = pageOf(s, key);
        return s.type === "edit" ? page : <WithBar key={key}>{page}</WithBar>;
      })}

      {/* The live workout stays mounted while minimized, so filming keeps going. */}
      {active && (
        <ActiveWorkout key={active.id} replacement={replacement} clearReplacement={() => replace(null)}
          hidden={!live}
          onMinimize={() => setOpen(null)}
          onFinished={(id) => { setOpen(null); setTab("home"); setStack([{ type: "workout", id, fresh: true }]); }}
        />
      )}

      <LeftBehind />
      <AppUpdate busy={!!active || stack.some((s) => s.type === "edit")} />
      {active && !live && (
        <><div className="mini-fade" aria-hidden="true" /><button className="mini-bar" onClick={() => setOpen("active")}>
          <span className="rec-dot" aria-hidden="true" />
          <span className="mini-text"><b>{active.title}</b><span>{leftOpen(active) ? "Not finished" : fmtClock(Date.now() - active.startedAt)}</span></span>
          <span className="mini-resume">Resume</span>
        </button></>
      )}

      {!live && (
        <nav className="tabbar" aria-label="Main">
          {TABS.map(({ id, label, Icon, On }) => (
            <button key={id} className={"tab" + (tab === id ? " on" : "")} onClick={() => { if (tab !== id) haptic(); setTab(id); setStack([]); }} aria-current={tab === id ? "page" : undefined}>
              {tab === id ? <On size={22} /> : <Icon size={22} />}
              <span>{label}</span>
            </button>
          ))}
        </nav>
      )}
    </div>
    <AskHost />
    <NumberPad />
    </CheckProvider>
  );
}
