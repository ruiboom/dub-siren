# Dub Syren

A simple browser-based **dub siren + tape-style delay** instrument with a skeuomorphic
hardware UI (rotary knobs, toggle/momentary buttons, a panel that looks like a real unit).

> Status: working. Siren + tape-delay engine, skeuomorphic panel, relative-drag
> knobs, presets, PANIC kill switch, and keyboard control are all in place;
> `npm run build` is clean and behavior is verified headlessly (drag reversal,
> keyboard, presets, panic — no console errors). Not yet verified by ear: actual
> audio output and the subjective feel of knob-drag/sound (need real speakers).

---

## What we're building

A single-screen virtual instrument. The user "plays" a dub siren with the mouse/touch
(or keyboard), and the siren feeds a dub echo. The whole point is hands-on, tactile
performance — turning knobs *while sound is playing* is the instrument, not a config step.

Two sections on one panel:

1. **Siren** — the sound source.
2. **Delay** — a tape-echo emulation the siren runs through. This is what makes it "dub".

---

## Tech stack

- **Audio:** Web Audio API. Core graph uses native nodes (`OscillatorNode`,
  `GainNode`, `DelayNode`, `BiquadFilterNode`, `WaveShaperNode`). An `AudioWorklet`
  is only warranted if/when we need custom DSP (tape saturation/noise) the native
  nodes can't approximate — start with native nodes, don't reach for a Worklet first.
- **Language:** TypeScript.
- **Build:** Vite.
- **UI:** Vanilla DOM + SVG/CSS. **No UI framework.** See "Why no framework" below.
- **No audio libraries** (no Tone.js etc.) unless we hit a real wall — the graph here
  is small and hand-rolling it keeps full control over the feedback path.

### Why no framework

Web Audio nodes are long-lived, stateful, and must not be recreated on render.
React/Vue re-render cycles are a well-known footgun here (nodes torn down and
rebuilt → clicks, dropped audio, lost feedback tails). The audio engine is a plain
TS module that owns the graph for the page's lifetime; the UI only reads/writes
`AudioParam`s and engine setters. Keep that separation strict.

---

## Architecture

```
src/
  audio/
    engine.ts        # owns the single AudioContext + whole node graph; setParam/trigger/panic
    siren.ts         # the siren voice (audio osc + LFO + gate)
    delay.ts         # tape-echo: delay line, filtered feedback, wow/flutter, soft-clip
    params.ts        # param ranges, default values, value<->knob mapping curves
    presets.ts       # named patch snapshots (params + waveform + LFO shape)
  ui/
    knob.ts          # skeuomorphic knob: RELATIVE vertical drag, nudge(), setSelected()
    button.ts        # momentary + toggle + segmented-selector builders
    panel.ts         # panel layout, control->engine wiring, presets, keyboard control
  main.ts            # bootstrap, resume AudioContext on first gesture
index.html
```

**Signal flow:**

```
                 LFO osc ──> depth gain ──┐ (modulates pitch)
                                           v
  audio osc ──> gate gain ──> siren level ──> [ DELAY ] ──> master ──> destination
                                                 │  ^
                                       wet/dry ──┘  │
                                                    │
                              feedback gain <── HPF<──LPF <── soft-clip <──┘
                                  └────────────────> (back into delay input)
```

The delay's feedback loop is filtered **inside** the loop so each repeat gets
darker/thinner — that recession is the dub sound, not a global EQ.

---

## Domain knowledge — Dub Siren

A dub siren is a tiny two-oscillator synth. There is **no sample playback** and no
musical keyboard — it's a siren/klaxon/laser noise box played with a trigger.

- **Audio oscillator** — the tone you hear. Waveform selectable: square and triangle
  are the classic dub timbres; offer sine + saw too. Base pitch set by a **Tone**
  knob (roughly 50 Hz–2 kHz, log-mapped).
- **LFO** — a slow oscillator that modulates the audio oscillator's pitch. This sweep
  *is* the siren:
  - **Triangle LFO** → smooth gliding "wee-ooo" ambulance sweep.
  - **Square LFO** → two-tone alternating klaxon (hi/lo beeping).
  - Optionally morph triangle↔square, and offer an A/D (rise/fall) "one-shot" mode.
- **LFO Rate** — modulation speed (~0.1–30 Hz).
- **LFO Depth** — how wide the pitch sweep (0 → none, up to several octaves).
- **Trigger** — a **momentary** button: the siren sounds only while held (gate the
  output `GainNode` with a short attack/release so it doesn't click). Provide a
  **Latch** toggle so it can also sustain hands-free.
- **Level** — siren output volume into the delay.

Implementation: LFO `OscillatorNode` → depth `GainNode` → `audioOsc.frequency`
(or `.detune` for musical octave-based depth). Gate with `gain.setTargetAtTime`,
~5–15 ms constants, to avoid pops on trigger.

---

## Domain knowledge — Dub Delay (tape echo)

Model a 1970s tape echo, not a clean digital delay. Authentic-but-imperfect is the goal.

- **Filtered feedback:** highpass + lowpass *in the feedback loop*. Each pass through
  the loop is re-filtered, so repeats progressively lose highs and lows and "move
  away". A single **Tone/Color** knob can drive both filters.
- **Self-oscillation:** feedback should be allowed past unity gain so the echo runs
  away into a howling drone — this is a core dub *performance* move, not a bug.
  Therefore a soft-clip (`WaveShaperNode`) or limiter in the loop / on master is
  **mandatory** so runaway feedback saturates instead of blowing up the output.
- **Wow & flutter:** a very small, slow LFO on `delayNode.delayTime` for tape pitch
  drift. Subtle (sub-cent to a few cents).
- **Time-knob pitch dive:** when the **Time** knob moves while repeats are sounding,
  the pitch of the tails bends — the signature dub "spaceship" sound. So **do NOT
  smooth/ramp `delayTime`** the way other params are smoothed; let it jump and let
  the artifact happen. (This is the one exception to the smoothing rule below.)
- **Controls:** Time, Feedback (Repeats), Tone/Color, Mix (dry↔wet). Time runs
  free (not tempo-synced) — that's the authentic dub feel.

---

## Web Audio gotchas (read before touching `audio/`)

- **AudioContext needs a user gesture.** Create or `resume()` it on the first
  click/tap/keydown, not on load. Reflect suspended state in the UI.
- **One AudioContext, one graph, page lifetime.** Build the graph once. Never
  recreate nodes in response to UI changes — only set params.
- **Smooth knob → param changes** with `AudioParam.setTargetAtTime()` (or
  `linearRampToValueAtTime`) to avoid zipper noise. **Exception:** `delayTime`
  (see "Time-knob pitch dive" above).
- **Map knob position → value with the right curve.** Frequency/time are perceptually
  log; use exponential/log mapping in `params.ts`, not linear.
- Oscillator nodes are single-use (one `start()`/`stop()`). The siren's audio osc
  runs continuously; gate it with a gain node rather than start/stopping per trigger.

---

## UI / skeuomorphic conventions

- **Knobs use RELATIVE vertical drag**, not circular tracing, and not absolute
  startY→value. Each pointermove applies its delta to the *current* value and
  clamps (`knob.ts`). This is deliberate: an absolute mapping has a dead-zone bug
  — over-drag past max, and on the way back you must "pay back" all the overshoot
  before the value moves (the reported "couldn't drag feedback below 90% once at
  115%"). Relative drag responds to direction changes instantly.
  - Calibration: `COARSE_PX` = px of travel for a full sweep (smaller = snappier;
    currently 130). `Shift` = fine (`FINE_SCALE`). Double-click = reset. Wheel +
    arrow keys also adjust. Pointer Events + pointer capture (wrapped in try/catch
    so synthetic test events don't throw).
  - Render: fixed bezel + rotating indicator via SVG `rotate()`. Sweep −135°..+135°.
- **Buttons:** **Trigger** = momentary; **Latch** = toggle (sustains hands-free);
  **PANIC** = single click (not momentary — momentary would fire twice per click);
  waveform/LFO selectors are segmented radio groups. Clear pressed/active state.
- **PANIC / kill switch:** `engine.panic()` stops the siren, zeroes feedback so the
  loop can't re-bloom, and briefly ducks master to flush the ringing tail. The UI
  must mirror it: feedback knob → 0, Latch → off. Bound to the PANIC button, the
  `K` key, and `Escape`.
- **Keyboard** (handled at window level in `panel.ts`): `T` hold = trigger;
  `1`–`9`,`0` = select the knob (in `KEY_ORDER`), shown as a small numbered badge;
  `-` / `=` adjust the selected knob (`Shift` = fine); `K`/`Esc` = panic. These
  keys don't collide with the knob's own focus handler (it only uses arrows/Home/End).
- **Presets:** `presets.ts` holds full snapshots (every param + waveform + LFO).
  Applying one drives `engine.setParam`/`setWaveform`/`setLfoShape` *and* syncs all
  knob/selector UI via the registries `panel.ts` keeps. Active preset is highlighted
  exclusively. Presets never start sound on their own.
- **Accessibility:** every control is a real focusable element with ARIA value +
  arrow-key support. Skeuomorphic ≠ inaccessible.
- **Aesthetic:** warm, analog, slightly worn hardware — gradients/highlights/shadows
  so controls read as tactile. One cohesive unit, not a web form.

### Control layout (implemented)

| Siren                          | Delay                     | Master   |
|--------------------------------|---------------------------|----------|
| Tone `1`                       | Time `5`                  | Output `0` |
| LFO Rate `2`                   | Feedback `6`              |          |
| LFO Depth `3`                  | Tone/Color `7`            |          |
| Level `4`                      | Mix `8`                   |          |
| Waveform select (sin/tri/sq/saw)| Wow `9`                   |          |
| LFO Shape (tri/sq)             |                           |          |
| Trigger + Latch + PANIC        |                           |          |

Presets row spans the top: Init · Air Raid · Two-Tone · Laser · Spaceship · Sonar.

---

## Conventions

- Comments: only when the *why* is non-obvious (e.g. "delayTime intentionally not
  ramped — preserves dub pitch artifact"). Don't narrate the obvious.
- Keep the audio engine framework-agnostic and side-effect-free on import (no
  AudioContext at module load).
- Don't add scope the task didn't ask for. This is a *simple* siren + delay; resist
  feature creep (multi-voice, presets, MIDI) unless requested.

## Commands

- `npm run dev` — Vite dev server (default port 5173).
- `npm run build` — type-check (`tsc`, strict) then bundle with Vite.
- `npm run preview` — serve the production build locally.

Audio needs a user gesture: the AudioContext starts on the first pointer
interaction with the panel and the POWER lamp switches to ON.

---

## Domain references

- Dub siren circuit/architecture: [Benidub DS71](https://benidub.com/products/ds71-dub-siren/),
  [Mitch Electronics siren LFO instructions](https://www.mitchelectronics.co.uk/resources/siren-lfo-synthesiser-instructions),
  [Chris Ball dub siren projects](https://www.chrisballprojects.co.uk/2014-2015-and-dub-sirens/)
- Dub delay technique: [Attack Magazine — Creating Dub Delays](https://www.attackmagazine.com/technique/tutorials/creating-dub-delays-with-standard-plugins/),
  [The Dub Scrolls — Effects](http://www.interruptor.ch/dub_fx.shtml)
- Web Audio: [MDN Web Audio best practices](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices),
  [Building a delay with Web Audio](https://tomhazledine.com/web-audio-delay/),
  [MDN AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Using_AudioWorklet)
- Skeuomorphic knob UI: [html5-knob](https://github.com/denilsonsa/html5-knob),
  [Rotational knob web component (dev.to)](https://dev.to/ndesmic/how-to-make-a-rotational-knob-input-with-web-components-43e3)
