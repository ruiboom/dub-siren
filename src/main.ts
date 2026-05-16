import "./style.css";
import { AudioEngine } from "./audio/engine.ts";
import { buildPanel } from "./ui/panel.ts";

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("#app element not found");

const engine = new AudioEngine();
app.append(buildPanel(engine));
