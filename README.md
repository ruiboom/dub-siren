# Dub Syren

A browser-based **dub siren + tape-style delay** instrument with a skeuomorphic
hardware interface — rotary knobs, momentary/toggle buttons, and a panel that
behaves like a real box. Built with the Web Audio API and no frameworks.

A *dub siren* is a small electronic noise box from Jamaican sound-system culture:
one oscillator whose pitch is swept by a low-frequency oscillator (the wail), fed
into a heavily-fed-back tape echo. Dub Syren models both halves and lets you play
them by hand.

---

## Table of contents

- [Quick start](#quick-start)
- [User guide](#user-guide)
  - [Powering on](#powering-on)
  - [The Siren section](#the-siren-section)
  - [The Delay section](#the-delay-section)
  - [Master & PANIC](#master--panic)
  - [Working the knobs](#working-the-knobs)
  - [Keyboard control](#keyboard-control)
  - [Presets](#presets)
  - [Getting the classic dub sound](#getting-the-classic-dub-sound)
- [How it works](#how-it-works-sound-design)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Development](#development)
- [Deployment](#deployment)
- [Browser support & iOS notes](#browser-support--ios-notes)
- [Accessibility](#accessibility)

---

## Quick start

```bash
npm install
npm run dev          # http://localhost:5173
```

Click/tap anywhere on the panel once to power the audio engine (browsers require
a user gesture before they allow sound — the **POWER** lamp turns from OFF to ON).

Production build:

```bash
npm run build        # type-checks, then bundles to dist/
npm run preview      # serve the production build locally
```

---

## User guide

### Powering on

Audio cannot start until you interact with the page — this is a browser rule, not
a bug. The first tap, click, or key press anywhere powers the engine and the
**POWER** lamp (top-right) switches to **ON**. The lamp always reflects the real
audio state: if the OS suspends audio (phone lock, a call, the iOS Ring switch),
it returns to OFF and the next gesture brings it back.

> **iPhone / iPad:** also set the hardware **Ring/Silent switch to Ring** and turn
> the volume up. iOS mutes Web Audio when the silent switch is engaged — the lamp
> will say ON but you'll hear nothing until the ringer is on.

### The Siren section

The siren is one audible oscillator whose pitch is continuously bent by an LFO
(low-frequency oscillator). That bend *is* the siren.

| Control | Range | Default | What it does |
|---|---|---|---|
| **Tone** | 50 Hz – 2 kHz | 220 Hz | Base pitch of the audible oscillator. |
| **Rate** | 0.1 – 30 Hz | 4 Hz | Speed of the LFO pitch sweep — slow wail vs. fast warble. |
| **Depth** | 0 – 2400 cents | 500 ct | How far the pitch swings (2400 ct = 2 octaves). |
| **Level** | 0 – 100% | 80% | Siren volume going into the delay. |
| **Wave** | sine / triangle / square / sawtooth | square | Oscillator timbre. Square and triangle are the classic dub tones. |
| **LFO** | triangle / square | triangle | Sweep shape. Triangle = smooth gliding *"wee-ooo"*; square = two-tone klaxon. |

**Trigger** (momentary): the siren sounds *only while held*. Press and release to
play it like a button.

**Latch** (toggle): sustains the siren hands-free so you can ride the knobs with
both hands. Toggle off to silence it. While Latch is on, Trigger is ignored.

### The Delay section

A tape-echo emulation — deliberately warm and imperfect, not a clean digital
delay. The feedback path is filtered *inside the loop*, so each repeat gets
darker and "moves away."

| Control | Range | Default | What it does |
|---|---|---|---|
| **Time** | 20 ms – 1.5 s | 350 ms | Echo spacing. **Turning it while repeats ring bends their pitch** — the signature dub "spaceship" dive. This is intentional. |
| **Feedback** | 0 – 115% | 45% | Number of repeats. **Past ~100% the echo self-oscillates** into a runaway howl — a core dub performance move. A soft-clip in the loop keeps it from blowing up. |
| **Tone** | 0 – 100% | 50% | Color of the feedback. Low = dark/distant/telephone-y (recedes fast); high = open and bright. |
| **Mix** | 0 – 100% | 35% | Dry → wet balance (equal-power). |
| **Wow** | 0 – 100% | 15% | Tape wow/flutter — slow pitch wobble of the echo. |

### Master & PANIC

- **Output** — overall volume (a safety limiter sits after it).
- **PANIC** — the kill switch for when self-oscillation runs away. It stops the
  siren, zeroes Feedback so the loop can't re-bloom, releases Latch, and briefly
  ducks the output to flush the ringing tail. Feedback stays at 0 — dial it back
  up deliberately. Also bound to the **K** key and **Esc**.

### Working the knobs

Knobs use **relative vertical drag**, the studio-plugin standard:

- **Drag up = increase, down = decrease.** It's relative, so reversing direction
  responds instantly — no dead zone even after pinning a knob to its limit.
- **Shift + drag** = fine adjustment.
- **Double-click** = reset to default.
- **Mouse wheel** over a knob = nudge (Shift = fine).
- **Focus + arrow keys** (`↑ ↓ ← →`), `Home` (min), `End` (max).

### Keyboard control

| Key | Action |
|---|---|
| **T** (hold) | Trigger the siren (release to stop). |
| **1–9, 0** | Select a knob (a small number badge marks each one; the selected knob glows). `0` = Output. |
| **-** / **=** | Decrease / increase the selected knob (**Shift** = fine). |
| **K** or **Esc** | PANIC. |

Knob number order: `1` Tone · `2` Rate · `3` Depth · `4` Level · `5` Time ·
`6` Feedback · `7` (delay) Tone · `8` Mix · `9` Wow · `0` Output.

### Presets

A row across the top loads full patches (every knob + waveform + LFO shape).
Presets never start sound on their own — you still trigger or latch the siren.
The active preset stays highlighted; changing any knob is non-destructive (the
preset isn't saved, just recalled).

| Preset | Character |
|---|---|
| **Init** | Neutral starting point (all defaults). |
| **Air Raid** | Slow, wide square-wave wail — classic warning siren. |
| **Two-Tone** | Square-LFO klaxon — alternating hi/lo "nee-naw." |
| **Laser** | Fast high sawtooth zap into a short, bright, high-feedback delay. |
| **Spaceship** | Deep triangle tone, huge 2-octave sweep, long dark delay near self-oscillation, heavy wow. |
| **Sonar** | Clean sine ping, gentle sweep, medium spacious echo. |

### Getting the classic dub sound

1. Load **Air Raid** (or Wave = square, LFO = triangle).
2. Hold **Trigger** (or hit **Latch**) and sweep **Rate** / **Depth** to shape the wail.
3. Push delay **Feedback** up toward and past 100% — it blooms into self-oscillation.
4. Ride the delay **Time** knob while it rings for the pitch-dive "throw."
5. Pull **Tone** down to make the repeats darker and more distant.
6. Hit **PANIC** (or **K**) when it gets away from you.

---

## How it works (sound design)

**Signal flow:**

```
                 LFO osc ── depth ──┐ (modulates pitch, in cents)
                                     v
  audio osc ── gate ── level ──► [ TAPE DELAY ] ──► master ──► limiter ──► out
                                       │  ▲
                              wet/dry ─┘  │
                                          │
                  feedback ◄─ HPF ◄─ LPF ◄─ soft-clip ◄─┘
                      └────────────────────► (back into the delay line)
```

- **Siren** — an `OscillatorNode` (the tone) plus a second `OscillatorNode` (the
  LFO) whose output is scaled by a gain (Depth, in cents) into the audio
  oscillator's `detune`. A gain node gates the sound with a short ramp so Trigger
  never clicks.
- **Tape delay** — a `DelayNode` with a feedback loop containing a high-pass
  filter, low-pass filter, and a `tanh` soft-clip. Filtering *inside* the loop is
  what makes repeats recede; the soft-clip turns runaway feedback into a bounded
  howl instead of a blow-up. A slow LFO on `delayTime` provides tape wow/flutter.
- **Why `Time` bends pitch** — moving a delay line's length while audio is in it
  resamples the buffer; that pitch artifact is the dub "throw," so `delayTime` is
  set instantly (deliberately *not* smoothed, unlike every other parameter).
- **Safety** — the in-loop soft-clip plus a `DynamicsCompressorNode` limiter on
  the master protect your speakers/ears during self-oscillation.

---

## Tech stack

- **Web Audio API** — native nodes only (`OscillatorNode`, `GainNode`,
  `DelayNode`, `BiquadFilterNode`, `WaveShaperNode`, `DynamicsCompressorNode`).
  No audio libraries.
- **TypeScript** (strict).
- **Vite** (build/dev).
- **Vanilla DOM + SVG/CSS** — no UI framework. Web Audio nodes are long-lived and
  must not be torn down by render cycles; the audio engine is a plain module that
  owns the graph for the page's lifetime and the UI only calls setters on it.

---

## Project structure

```
src/
  audio/
    engine.ts     # owns the single AudioContext + whole node graph; start/setParam/trigger/panic
    siren.ts      # the siren voice (audio osc + LFO + gate)
    delay.ts      # tape echo: delay line, filtered feedback, soft-clip, wow/flutter
    params.ts     # every control's range, default, and knob<->value mapping curve
    presets.ts    # named patch snapshots
  ui/
    knob.ts       # skeuomorphic knob: relative vertical drag, nudge(), setSelected()
    button.ts     # momentary / toggle / segmented-selector builders
    panel.ts      # panel layout, control→engine wiring, presets, keyboard, power bootstrap
  main.ts         # mounts the panel
  style.css       # the skeuomorphic look
index.html
```

Key invariants (see `CLAUDE.md` for the full rationale):

- One `AudioContext`, one graph, built once on first gesture, never rebuilt.
- All knob→param changes are smoothed (`setTargetAtTime`) **except** `delayTime`.
- Knob drag is relative/incremental, not absolute (avoids a clamp dead-zone).
- The UI never touches audio nodes — only `engine` setters.

---

## Development

**Prerequisites:** Node `22.x` (pinned in `package.json` / `.nvmrc`).

```bash
npm install          # install Vite + TypeScript
npm run dev          # dev server with HMR at http://localhost:5173
npm run build        # tsc (strict type-check) then vite build → dist/
npm run preview      # serve the built dist/ locally
```

`npm run build` fails on any type error by design — fix it before deploying.

---

## Deployment

The app is a fully static, client-side SPA — no backend, env vars, or SSR. It
hosts anywhere that serves static files. It's deployed on **Vercel**, which
auto-detects Vite (build `npm run build`, output `dist/`); no `vercel.json` is
needed.

**Vercel CLI:**

```bash
npx vercel           # first run: preview deploy + link the project
npx vercel --prod    # promote to production
```

**Vercel + GitHub (push-to-deploy):** push the repo to GitHub, import it at
vercel.com, accept the detected settings. Every push to `main` then deploys; PRs
get preview URLs.

---

## Browser support & iOS notes

Works in any modern browser with the Web Audio API (Chrome, Edge, Firefox,
Safari, mobile Safari/Chrome).

iOS Safari specifics, all handled in the app:

- Audio requires a user gesture (handled — any tap/key powers it on).
- iOS parks the context in `suspended`/`interrupted` on lock, calls, or the Ring
  switch; the app resumes on the next gesture and the lamp tracks real state.
- **The hardware Ring/Silent switch mutes Web Audio.** Set it to Ring and raise
  the volume to actually hear output.
- Safari caches aggressively — hard-reload after a redeploy.

---

## Accessibility

Every control is a real focusable element with ARIA slider semantics
(`aria-valuenow` / `min` / `max` / text), keyboard adjustment, and visible focus.
Skeuomorphic styling does not remove keyboard or screen-reader access.
