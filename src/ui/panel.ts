import type { AudioEngine } from "../audio/engine.ts";
import { PARAMS, WAVEFORMS, LFO_SHAPES, DEFAULT_WAVEFORM, DEFAULT_LFO_SHAPE } from "../audio/params.ts";
import type { ParamId, Waveform, LfoShape } from "../audio/params.ts";
import { PRESETS } from "../audio/presets.ts";
import type { Preset } from "../audio/presets.ts";
import { createKnob } from "./knob.ts";
import type { Knob } from "./knob.ts";
import { createMomentaryButton, createToggleButton, createSelector } from "./button.ts";

// Number keys 1..9,0 select a knob in this order; -/= then adjust it.
const KEY_ORDER: ParamId[] = [
  "sirenTone",
  "sirenLfoRate",
  "sirenLfoDepth",
  "sirenLevel",
  "delayTime",
  "delayFeedback",
  "delayTone",
  "delayMix",
  "delayWow",
  "masterOutput",
];
const keyHint = (id: ParamId): string => {
  const i = KEY_ORDER.indexOf(id);
  return i === 9 ? "0" : String(i + 1);
};

// Builds the hardware panel and wires every control to the engine. The first
// pointer interaction anywhere on the panel starts the AudioContext (browsers
// require a user gesture); the POWER lamp reflects running state.
export function buildPanel(engine: AudioEngine): HTMLElement {
  const root = document.createElement("div");
  root.className = "panel";

  const knobs = new Map<ParamId, Knob>();
  const mkKnob = (id: ParamId): HTMLElement => {
    const k = createKnob({
      spec: PARAMS[id],
      value: PARAMS[id].default,
      keyHint: keyHint(id),
      onChange: (v) => engine.setParam(id, v),
    });
    knobs.set(id, k);
    return k.el;
  };

  const lamp = document.createElement("span");

  // --- header ---
  const header = document.createElement("header");
  header.className = "panel__header";

  const brand = document.createElement("div");
  brand.className = "brand";
  brand.innerHTML = `<span class="brand__name">DUB&nbsp;SYREN</span><span class="brand__sub">siren · tape echo</span>`;

  lamp.className = "lamp";
  const status = document.createElement("span");
  status.className = "lamp__label";
  status.textContent = "OFF";
  const power = document.createElement("div");
  power.className = "power";
  power.append(lamp, status);

  header.append(brand, power);

  // --- power bootstrap ---
  // The lamp tracks the AudioContext's REAL state (iOS suspends/interrupts it
  // on lock, calls, the Ring switch). We listen for several gesture types and
  // keep listening — a single `once` pointerdown locks iOS users out if the
  // first attempt doesn't reach "running"; any later gesture also auto-resumes
  // after an interruption.
  const reflectPower = (running: boolean): void => {
    lamp.classList.toggle("is-on", running);
    status.textContent = running ? "ON" : "OFF";
  };
  engine.onStateChange(reflectPower);
  const POWER_GESTURES = ["pointerdown", "touchend", "mousedown", "keydown"] as const;
  const tryPowerOn = (): void => {
    void engine.start();
  };
  for (const g of POWER_GESTURES) {
    window.addEventListener(g, tryPowerOn, { capture: true });
  }

  // --- siren section ---
  const siren = section("SIREN");
  siren.body.append(
    mkKnob("sirenTone"),
    mkKnob("sirenLfoRate"),
    mkKnob("sirenLfoDepth"),
    mkKnob("sirenLevel"),
  );

  const waveSel = createSelector<Waveform>("WAVE", WAVEFORMS, DEFAULT_WAVEFORM, (w) =>
    engine.setWaveform(w),
  );
  const lfoSel = createSelector<LfoShape>("LFO", LFO_SHAPES, DEFAULT_LFO_SHAPE, (s) =>
    engine.setLfoShape(s),
  );
  const sirenSwitches = document.createElement("div");
  sirenSwitches.className = "switchbank";
  sirenSwitches.append(waveSel.el, lfoSel.el);

  // Latch sustains the siren hands-free; otherwise Trigger is momentary.
  let latched = false;
  const setTriggerVisual = (on: boolean): void => {
    trigger.el.classList.toggle("is-pressed", on);
  };
  const fireTrigger = (on: boolean): void => {
    if (!latched) engine.trigger(on);
    setTriggerVisual(on);
  };
  const trigger = createMomentaryButton("TRIGGER", (on) => {
    if (!latched) engine.trigger(on);
  });
  const latch = createToggleButton("LATCH", false, (on) => {
    latched = on;
    engine.trigger(on);
  });
  const doPanic = (): void => {
    engine.panic();
    knobs.get("delayFeedback")?.set(0);
    latched = false;
    latch.set(false);
    setTriggerVisual(false);
  };
  const panicBtn = document.createElement("button");
  panicBtn.type = "button";
  panicBtn.className = "btn btn--panic";
  panicBtn.textContent = "PANIC";
  panicBtn.addEventListener("click", doPanic);

  const triggerBank = document.createElement("div");
  triggerBank.className = "triggerbank";
  triggerBank.append(trigger.el, latch.el, panicBtn);

  siren.body.append(sirenSwitches, triggerBank);

  // --- delay section ---
  const delay = section("DELAY");
  delay.body.append(
    mkKnob("delayTime"),
    mkKnob("delayFeedback"),
    mkKnob("delayTone"),
    mkKnob("delayMix"),
    mkKnob("delayWow"),
  );

  // --- master ---
  const master = section("MASTER");
  master.body.append(mkKnob("masterOutput"));

  const rack = document.createElement("div");
  rack.className = "rack";
  rack.append(siren.el, delay.el, master.el);

  // --- presets ---
  const presetButtons = new Map<string, HTMLButtonElement>();
  const applyPreset = (p: Preset): void => {
    for (const id of Object.keys(p.params) as ParamId[]) {
      engine.setParam(id, p.params[id]);
      knobs.get(id)?.set(p.params[id]);
    }
    engine.setWaveform(p.waveform);
    waveSel.set(p.waveform);
    engine.setLfoShape(p.lfo);
    lfoSel.set(p.lfo);
    for (const [name, btn] of presetButtons) btn.classList.toggle("is-on", name === p.name);
  };

  const presets = document.createElement("div");
  presets.className = "presets";
  const presetsCap = document.createElement("span");
  presetsCap.className = "presets__label";
  presetsCap.textContent = "PRESETS";
  presets.append(presetsCap);
  for (const p of PRESETS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn--preset";
    b.textContent = p.name;
    b.addEventListener("click", () => applyPreset(p));
    presetButtons.set(p.name, b);
    presets.append(b);
  }

  const hint = document.createElement("p");
  hint.className = "hint";
  hint.textContent =
    "Drag knobs vertically (Shift = fine, double-click = reset). Keys: T = trigger · 1-0 pick a knob, - / = adjust · K = panic.";

  // --- keyboard control ---
  let selected: ParamId | null = null;
  const select = (id: ParamId): void => {
    if (selected) knobs.get(selected)?.setSelected(false);
    selected = id;
    knobs.get(id)?.setSelected(true);
    knobs.get(id)?.el.querySelector<HTMLElement>(".knob__dial")?.focus();
  };

  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === "t" || k === "T") {
      if (!e.repeat) fireTrigger(true);
      e.preventDefault();
      return;
    }
    if (k === "k" || k === "K" || k === "Escape") {
      doPanic();
      e.preventDefault();
      return;
    }
    if (/^[0-9]$/.test(k)) {
      const idx = k === "0" ? 9 : Number(k) - 1;
      select(KEY_ORDER[idx]);
      e.preventDefault();
      return;
    }
    if ((k === "-" || k === "=" || k === "+") && selected) {
      knobs.get(selected)?.nudge(k === "-" ? -1 : 1, e.shiftKey);
      e.preventDefault();
    }
  });
  window.addEventListener("keyup", (e) => {
    if (e.key === "t" || e.key === "T") fireTrigger(false);
  });

  root.append(
    screw("tl"),
    screw("tr"),
    screw("bl"),
    screw("br"),
    header,
    presets,
    rack,
    hint,
  );
  return root;
}

function section(title: string): { el: HTMLElement; body: HTMLElement } {
  const el = document.createElement("section");
  el.className = "section";
  const cap = document.createElement("h2");
  cap.className = "section__title";
  cap.textContent = title;
  const body = document.createElement("div");
  body.className = "section__body";
  el.append(cap, body);
  return { el, body };
}

function screw(pos: string): HTMLElement {
  const s = document.createElement("span");
  s.className = `screw screw--${pos}`;
  return s;
}
