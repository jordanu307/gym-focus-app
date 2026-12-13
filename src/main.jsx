import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/figtree/500.css";
import "@fontsource/figtree/600.css";
import "@fontsource/figtree/700.css";
import "@fontsource/figtree/800.css";
import "./styles.css";
import App from "./App.jsx";
import { IS_DEMO, getState } from "./lib/store.js";

const render = () => createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// The demo draws its sample timelapses first, so the covers are there on the first screen.
if (IS_DEMO) import("./lib/demoFrames.js").then((m) => m.seedDemoFrames(getState().workouts)).catch(() => {}).finally(render);
else render();
