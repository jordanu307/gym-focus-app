import "./lib/frame.js";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/rubik/wght.css";
import "./styles.css";
import { FigureSymbols } from "./components/BodyMap.jsx";
import App from "./App.jsx";
import Oops from "./components/Oops.jsx";
import "./paper.css";
import "./session.css";
import "./story.css";
import "./insights.css";
import "./system.css";
import "./pages.css";
import "./safety.css";
import { IS_DEMO, getState } from "./lib/store.js";
import { startTheme } from "./lib/theme.js";
import { unlockAudio } from "./lib/haptics.js";
import { startNative } from "./lib/native.js";
startTheme();

// iPhone Safari only shows pressed (:active) styles when a touch listener exists.
document.addEventListener("touchstart", () => {}, { passive: true });
// Sounds can only start after a tap, so the first tap anywhere gets audio ready for the rest timer.
document.addEventListener("pointerdown", unlockAudio, { capture: true, passive: true });

const render = () => {
  createRoot(document.getElementById("root")).render(
    <StrictMode>
      <Oops>
        <FigureSymbols />
        <App />
      </Oops>
    </StrictMode>,
  );
  requestAnimationFrame(() => setTimeout(startNative));
};

// The demo draws its sample timelapses first, so the covers are there on the first screen.
if (IS_DEMO) import("./lib/demoFrames.js").then((m) => m.seedDemoFrames(getState().workouts)).catch(() => {}).finally(render);
else render();
