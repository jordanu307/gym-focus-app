import { useState } from "react";
import Lift from "./screens/Lift.jsx";
import You from "./screens/You.jsx";
import Friends from "./screens/Friends.jsx";
import { IconFriends, IconPlate, IconYou } from "./components/icons.jsx";

const TABS = [
  { id: "friends", label: "Friends", Icon: IconFriends },
  { id: "lift", label: "Lift", Icon: IconPlate },
  { id: "you", label: "You", Icon: IconYou },
];

export default function App() {
  const [tab, setTab] = useState("lift");
  const [openSession, setOpenSession] = useState(null);

  return (
    <div className="app">
      {/* Lift stays mounted so a workout keeps running while you look at other tabs. */}
      <Lift active={tab === "lift"} onSaved={(id) => { setOpenSession(id); setTab("you"); }} />
      {tab === "you" && <You openId={openSession} onOpened={() => setOpenSession(null)} />}
      {tab === "friends" && <Friends />}

      <nav className="tabbar" aria-label="Main">
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} className={"tab" + (tab === id ? " on" : "")} onClick={() => setTab(id)}
            aria-current={tab === id ? "page" : undefined}>
            <Icon size={26} />
            <span className="sr">{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
