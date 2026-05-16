// Skeuomorphic buttons. Momentary = on only while held (the siren trigger);
// toggle = latching; selector = segmented radio group (waveform / LFO shape).

export interface MomentaryButton {
  readonly el: HTMLElement;
}

export function createMomentaryButton(label: string, onChange: (on: boolean) => void): MomentaryButton {
  const el = document.createElement("button");
  el.type = "button";
  el.className = "btn btn--momentary";
  el.textContent = label;

  let down = false;
  const press = (on: boolean): void => {
    if (on === down) return;
    down = on;
    el.classList.toggle("is-pressed", on);
    onChange(on);
  };

  el.addEventListener("pointerdown", (e) => {
    el.setPointerCapture(e.pointerId);
    press(true);
  });
  const release = (): void => press(false);
  el.addEventListener("pointerup", release);
  el.addEventListener("pointercancel", release);
  el.addEventListener("pointerleave", () => {
    if (down) press(false);
  });
  el.addEventListener("keydown", (e) => {
    if ((e.key === " " || e.key === "Enter") && !e.repeat) {
      e.preventDefault();
      press(true);
    }
  });
  el.addEventListener("keyup", (e) => {
    if (e.key === " " || e.key === "Enter") press(false);
  });

  return { el };
}

export interface ToggleButton {
  readonly el: HTMLElement;
  set(on: boolean): void;
}

export function createToggleButton(
  label: string,
  initial: boolean,
  onChange: (on: boolean) => void,
): ToggleButton {
  const el = document.createElement("button");
  el.type = "button";
  el.className = "btn btn--toggle";
  el.textContent = label;

  let on = initial;
  const apply = (): void => {
    el.classList.toggle("is-on", on);
    el.setAttribute("aria-pressed", String(on));
  };
  apply();

  el.addEventListener("click", () => {
    on = !on;
    apply();
    onChange(on);
  });

  return {
    el,
    set(next: boolean) {
      on = next;
      apply();
    },
  };
}

export interface Selector<T extends string> {
  readonly el: HTMLElement;
  set(value: T): void;
}

export function createSelector<T extends string>(
  label: string,
  options: readonly T[],
  value: T,
  onChange: (value: T) => void,
): Selector<T> {
  const el = document.createElement("div");
  el.className = "selector";
  el.setAttribute("role", "radiogroup");
  el.setAttribute("aria-label", label);

  const cap = document.createElement("div");
  cap.className = "selector__label";
  cap.textContent = label;

  const row = document.createElement("div");
  row.className = "selector__row";

  let current = value;
  const buttons = new Map<T, HTMLButtonElement>();

  const refresh = (): void => {
    for (const [opt, btn] of buttons) {
      const active = opt === current;
      btn.classList.toggle("is-on", active);
      btn.setAttribute("aria-checked", String(active));
      btn.tabIndex = active ? 0 : -1;
    }
  };

  for (const opt of options) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn--seg";
    btn.setAttribute("role", "radio");
    btn.textContent = opt;
    btn.addEventListener("click", () => {
      current = opt;
      refresh();
      onChange(opt);
    });
    buttons.set(opt, btn);
    row.append(btn);
  }
  refresh();

  el.append(cap, row);

  return {
    el,
    set(next: T) {
      current = next;
      refresh();
    },
  };
}
