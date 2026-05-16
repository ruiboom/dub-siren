import type { ParamId, Waveform, LfoShape } from "./params.ts";

// Starting-point patches. Each is a full snapshot: every continuous param plus
// the oscillator/LFO shapes. Applying a preset never starts sound on its own —
// the siren still only sounds when triggered or latched.
export interface Preset {
  name: string;
  waveform: Waveform;
  lfo: LfoShape;
  params: Record<ParamId, number>;
}

export const PRESETS: Preset[] = [
  {
    name: "Init",
    waveform: "square",
    lfo: "triangle",
    params: {
      sirenTone: 220,
      sirenLfoRate: 4,
      sirenLfoDepth: 500,
      sirenLevel: 0.8,
      delayTime: 0.35,
      delayFeedback: 0.45,
      delayTone: 0.5,
      delayMix: 0.35,
      delayWow: 0.15,
      masterOutput: 0.8,
    },
  },
  {
    name: "Air Raid",
    waveform: "square",
    lfo: "triangle",
    params: {
      sirenTone: 280,
      sirenLfoRate: 0.5,
      sirenLfoDepth: 1900,
      sirenLevel: 0.85,
      delayTime: 0.42,
      delayFeedback: 0.55,
      delayTone: 0.5,
      delayMix: 0.45,
      delayWow: 0.25,
      masterOutput: 0.8,
    },
  },
  {
    name: "Two-Tone",
    waveform: "square",
    lfo: "square",
    params: {
      sirenTone: 540,
      sirenLfoRate: 4.5,
      sirenLfoDepth: 760,
      sirenLevel: 0.8,
      delayTime: 0.3,
      delayFeedback: 0.4,
      delayTone: 0.6,
      delayMix: 0.35,
      delayWow: 0.1,
      masterOutput: 0.8,
    },
  },
  {
    name: "Laser",
    waveform: "sawtooth",
    lfo: "triangle",
    params: {
      sirenTone: 900,
      sirenLfoRate: 16,
      sirenLfoDepth: 1300,
      sirenLevel: 0.75,
      delayTime: 0.14,
      delayFeedback: 0.82,
      delayTone: 0.85,
      delayMix: 0.5,
      delayWow: 0.15,
      masterOutput: 0.75,
    },
  },
  {
    name: "Spaceship",
    waveform: "triangle",
    lfo: "triangle",
    params: {
      sirenTone: 170,
      sirenLfoRate: 0.35,
      sirenLfoDepth: 2400,
      sirenLevel: 0.8,
      delayTime: 0.7,
      delayFeedback: 0.95,
      delayTone: 0.28,
      delayMix: 0.55,
      delayWow: 0.55,
      masterOutput: 0.75,
    },
  },
  {
    name: "Sonar",
    waveform: "sine",
    lfo: "triangle",
    params: {
      sirenTone: 660,
      sirenLfoRate: 0.8,
      sirenLfoDepth: 220,
      sirenLevel: 0.8,
      delayTime: 0.55,
      delayFeedback: 0.7,
      delayTone: 0.4,
      delayMix: 0.5,
      delayWow: 0.3,
      masterOutput: 0.8,
    },
  },
];
