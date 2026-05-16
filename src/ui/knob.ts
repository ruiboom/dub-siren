import { fromNorm, toNorm } from "../audio/params.ts";
import type { ParamSpec } from "../audio/params.ts";

// A skeuomorphic rotary knob. Interaction is studio-plugin standard: VERTICAL
// drag, up = increase. The drag is RELATIVE/incremental — each move applies its
// delta to the current value and clamps. (An absolute startY->value mapping has
// a nasty dead-zone: over-drag past the max, then on the way back you must "pay
// back" all the overshoot before the value moves. Relative has no dead-zone, so
// reversing direction responds instantly.) Shift = fine, double-click = reset,
// wheel + arrow keys also work. Visible sweep is -135deg..+135deg.

const ANGLE_MIN = -135;
const ANGLE_RANGE = 270;
const COARSE_PX = 130; // px of travel for a full 0..1 sweep (smaller = snappier)
const FINE_SCALE = 0.18; // shift-drag precision multiplier
const STEP = 0.03; // wheel / keyboard nudge (fraction of range)
const FINE_STEP = 0.2; // shift multiplier for stepped input

let uid = 0;

export interface Knob {
  readonly el: HTMLElement;
  /** Reflect an externally-set value into the dial (no onChange). */
  set(value: number): void;
  /** Stepped change for keyboard control. dir is +1 / -1. */
  nudge(dir: number, fine: boolean): void;
  /** Highlight when picked via a number key. */
  setSelected(on: boolean): void;
}

export interface KnobOptions {
  spec: ParamSpec;
  value: number;
  keyHint?: string;
  onChange: (value: number) => void;
}

export function createKnob({ spec, value, keyHint, onChange }: KnobOptions): Knob {
  let t = toNorm(spec, value);
  const id = `knob${uid++}`;

  const el = document.createElement("div");
  el.className = "knob";

  const label = document.createElement("div");
  label.className = "knob__label";
  label.textContent = spec.label;
  if (keyHint) {
    const badge = document.createElement("span");
    badge.className = "knob__key";
    badge.textContent = keyHint;
    label.append(" ", badge);
  }

  const dial = document.createElement("div");
  dial.className = "knob__dial";
  dial.setAttribute("role", "slider");
  dial.setAttribute("tabindex", "0");
  dial.setAttribute("aria-label", spec.label);
  dial.innerHTML = svg(id);

  const readout = document.createElement("div");
  readout.className = "knob__readout";

  el.append(label, dial, readout);
  const rotor = dial.querySelector<SVGGElement>(".knob__rotor")!;

  const render = (): void => {
    const angle = ANGLE_MIN + t * ANGLE_RANGE;
    rotor.setAttribute("transform", `rotate(${angle.toFixed(2)} 50 50)`);
    const v = fromNorm(spec, t);
    readout.textContent = format(spec, v);
    dial.setAttribute("aria-valuemin", String(spec.min));
    dial.setAttribute("aria-valuemax", String(spec.max));
    dial.setAttribute("aria-valuenow", v.toFixed(4));
    dial.setAttribute("aria-valuetext", format(spec, v));
  };

  const apply = (nextT: number): void => {
    const c = Math.min(1, Math.max(0, nextT));
    if (c === t) return;
    t = c;
    render();
    onChange(fromNorm(spec, t));
  };

  // --- relative vertical drag ---
  let dragging = false;
  let lastY = 0;

  dial.addEventListener("pointerdown", (e) => {
    dragging = true;
    lastY = e.clientY;
    try {
      dial.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic events have no real pointer to capture */
    }
    dial.classList.add("is-active");
    e.preventDefault();
  });

  dial.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dy = lastY - e.clientY; // up = positive
    lastY = e.clientY;
    apply(t + (dy / COARSE_PX) * (e.shiftKey ? FINE_SCALE : 1));
  });

  const end = (e: PointerEvent): void => {
    if (!dragging) return;
    dragging = false;
    try {
      if (dial.hasPointerCapture(e.pointerId)) dial.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    dial.classList.remove("is-active");
  };
  dial.addEventListener("pointerup", end);
  dial.addEventListener("pointercancel", end);

  dial.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const dir = e.deltaY < 0 ? 1 : -1;
      apply(t + dir * STEP * (e.shiftKey ? FINE_STEP : 1));
    },
    { passive: false },
  );

  dial.addEventListener("dblclick", () => apply(toNorm(spec, spec.default)));

  dial.addEventListener("keydown", (e) => {
    const s = STEP * (e.shiftKey ? FINE_STEP : 1);
    switch (e.key) {
      case "ArrowUp":
      case "ArrowRight":
        apply(t + s);
        break;
      case "ArrowDown":
      case "ArrowLeft":
        apply(t - s);
        break;
      case "Home":
        apply(0);
        break;
      case "End":
        apply(1);
        break;
      default:
        return;
    }
    e.preventDefault();
  });

  render();

  return {
    el,
    set(v: number) {
      t = toNorm(spec, v);
      render();
    },
    nudge(dir: number, fine: boolean) {
      apply(t + dir * STEP * (fine ? FINE_STEP : 1));
    },
    setSelected(on: boolean) {
      el.classList.toggle("is-selected", on);
    },
  };
}

function format(spec: ParamSpec, value: number): string {
  switch (spec.unit) {
    case "Hz":
      return value >= 1000 ? `${(value / 1000).toFixed(2)} kHz` : `${Math.round(value)} Hz`;
    case "s":
      return value < 1 ? `${Math.round(value * 1000)} ms` : `${value.toFixed(2)} s`;
    case "ct":
      return `${Math.round(value)} ct`;
    default:
      return `${Math.round(value * 100)}%`;
  }
}

function svg(id: string): string {
  return `
<svg viewBox="0 0 100 100" class="knob__svg" aria-hidden="true">
  <defs>
    <radialGradient id="${id}-cap" cx="38%" cy="34%" r="75%">
      <stop offset="0%" stop-color="#5a5f66"/>
      <stop offset="55%" stop-color="#34383d"/>
      <stop offset="100%" stop-color="#191b1e"/>
    </radialGradient>
    <radialGradient id="${id}-bezel" cx="50%" cy="42%" r="62%">
      <stop offset="0%" stop-color="#3b3f45"/>
      <stop offset="78%" stop-color="#202327"/>
      <stop offset="100%" stop-color="#0c0d0f"/>
    </radialGradient>
  </defs>
  <circle cx="50" cy="50" r="47" fill="url(#${id}-bezel)" stroke="#000" stroke-width="1"/>
  <circle cx="50" cy="50" r="46" fill="none" stroke="#6b7178" stroke-width="0.6" stroke-opacity="0.4"/>
  ${ticks()}
  <circle cx="50" cy="50" r="33" fill="url(#${id}-cap)" stroke="#0a0b0c" stroke-width="1"/>
  <circle cx="50" cy="50" r="33" fill="none" stroke="#7d848c" stroke-width="0.5" stroke-opacity="0.35"/>
  <g class="knob__rotor">
    <rect x="48.4" y="18" width="3.2" height="20" rx="1.6" fill="#f2d27a"/>
    <circle cx="50" cy="22" r="1.6" fill="#fff2c2"/>
  </g>
</svg>`;
}

function ticks(): string {
  const out: string[] = [];
  const count = 11;
  for (let i = 0; i < count; i++) {
    const a = ((ANGLE_MIN + (i / (count - 1)) * ANGLE_RANGE) * Math.PI) / 180;
    const sin = Math.sin(a);
    const cos = -Math.cos(a);
    const x1 = 50 + sin * 40;
    const y1 = 50 + cos * 40;
    const x2 = 50 + sin * 44;
    const y2 = 50 + cos * 44;
    out.push(
      `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(
        2,
      )}" stroke="#8b9198" stroke-width="1.2" stroke-linecap="round" stroke-opacity="0.55"/>`,
    );
  }
  return out.join("");
}
