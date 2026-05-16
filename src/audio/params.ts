// Single source of truth for every continuous control: range, default, and the
// mapping curve between a knob's 0..1 position and the real value. Frequencies and
// times are perceptually logarithmic, so they use a 'log' curve, not linear.

export type Curve = "lin" | "log";

export interface ParamSpec {
  id: ParamId;
  label: string;
  min: number;
  max: number;
  default: number;
  curve: Curve;
  unit: string;
}

export type ParamId =
  | "sirenTone"
  | "sirenLfoRate"
  | "sirenLfoDepth"
  | "sirenLevel"
  | "delayTime"
  | "delayFeedback"
  | "delayTone"
  | "delayMix"
  | "delayWow"
  | "masterOutput";

export const PARAMS: Record<ParamId, ParamSpec> = {
  sirenTone: { id: "sirenTone", label: "Tone", min: 50, max: 2000, default: 220, curve: "log", unit: "Hz" },
  sirenLfoRate: { id: "sirenLfoRate", label: "Rate", min: 0.1, max: 30, default: 4, curve: "log", unit: "Hz" },
  // LFO depth is peak detune applied to the audio oscillator, in cents (1200 = 1 octave).
  sirenLfoDepth: { id: "sirenLfoDepth", label: "Depth", min: 0, max: 2400, default: 500, curve: "lin", unit: "ct" },
  sirenLevel: { id: "sirenLevel", label: "Level", min: 0, max: 1, default: 0.8, curve: "lin", unit: "" },

  delayTime: { id: "delayTime", label: "Time", min: 0.02, max: 1.5, default: 0.35, curve: "log", unit: "s" },
  // Feedback is allowed past unity so the echo can run away into self-oscillation
  // (a core dub performance move). The soft-clip in the feedback loop keeps it safe.
  delayFeedback: { id: "delayFeedback", label: "Feedback", min: 0, max: 1.15, default: 0.45, curve: "lin", unit: "" },
  delayTone: { id: "delayTone", label: "Tone", min: 0, max: 1, default: 0.5, curve: "lin", unit: "" },
  delayMix: { id: "delayMix", label: "Mix", min: 0, max: 1, default: 0.35, curve: "lin", unit: "" },
  delayWow: { id: "delayWow", label: "Wow", min: 0, max: 1, default: 0.15, curve: "lin", unit: "" },

  masterOutput: { id: "masterOutput", label: "Output", min: 0, max: 1, default: 0.8, curve: "lin", unit: "" },
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Knob position (0..1) -> real value. */
export function fromNorm(spec: ParamSpec, t: number): number {
  const n = clamp(t, 0, 1);
  return spec.curve === "log"
    ? spec.min * Math.pow(spec.max / spec.min, n)
    : spec.min + (spec.max - spec.min) * n;
}

/** Real value -> knob position (0..1). */
export function toNorm(spec: ParamSpec, value: number): number {
  const v = clamp(value, spec.min, spec.max);
  const t =
    spec.curve === "log"
      ? Math.log(v / spec.min) / Math.log(spec.max / spec.min)
      : (v - spec.min) / (spec.max - spec.min);
  return clamp(t, 0, 1);
}

export type Waveform = "sine" | "triangle" | "square" | "sawtooth";
export type LfoShape = "triangle" | "square";

export const WAVEFORMS: Waveform[] = ["sine", "triangle", "square", "sawtooth"];
export const LFO_SHAPES: LfoShape[] = ["triangle", "square"];

export const DEFAULT_WAVEFORM: Waveform = "square";
export const DEFAULT_LFO_SHAPE: LfoShape = "triangle";
