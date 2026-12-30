import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/archivo/wdth.css";
import "./styles.css";
import { FigureSymbols } from "./components/BodyMap.jsx";
import App from "./App.jsx";
import "./paper.css";
import "./session.css";
import "./story.css";
import "./insights.css";
import "./profile.css";
import { IS_DEMO, getState } from "./lib/store.js";
import { unlockAudio } from "./lib/haptics.js";

// iPhone Safari only shows pressed (:active) styles when a touch listener exists.
document.addEventListener("touchstart", () => {}, { passive: true });
// Sounds can only start after a tap, so the first tap anywhere gets audio ready for the rest timer.
document.addEventListener("pointerdown", unlockAudio, { capture: true, passive: true });

const render = () => createRoot(document.getElementById("root")).render(
  <StrictMode>
    <FigureSymbols />
    <App />
  </StrictMode>,
);

// The demo draws its sample timelapses first, so the covers are there on the first screen.
if (IS_DEMO) import("./lib/demoFrames.js").then((m) => m.seedDemoFrames(getState().workouts)).catch(() => {}).finally(render);
else render();
