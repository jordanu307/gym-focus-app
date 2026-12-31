// The website about Spotter (about.html). It's a separate page that borrows the app's own parts, so what you see here
// is what the app does.
import "../lib/frame.js";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/rubik/wght.css";
import "../styles.css";
import "../system.css";
import "../components/form-demo.css";
import "../components/muscle-map.css";
import { FigureSymbols } from "../components/BodyMap.jsx";
import Site from "./Site.jsx";
import "./site.css";

const dark = matchMedia("(prefers-color-scheme: dark)");
const theme = () => { document.documentElement.dataset.theme = dark.matches ? "dark" : "light"; };
theme();
dark.addEventListener("change", theme);

createRoot(document.getElementById("site")).render(<><FigureSymbols /><Site /></>);
