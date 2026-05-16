import type { Waveform, LfoShape } from "./params.ts";

// The siren voice: one audible oscillator whose pitch is swept by an LFO. That
// sweep IS the siren — triangle LFO = gliding "wee-ooo", square LFO = two-tone
// klaxon. The voice runs continuously and is gated by a short envelope so the
// momentary trigger never clicks.
export class Siren {
  readonly out: GainNode;

  private readonly ctx: AudioContext;
  private readonly osc: OscillatorNode;
  private readonly lfo: OscillatorNode;
  private readonly depth: GainNode; // LFO depth in cents -> osc.detune
  private readonly gate: GainNode; // trigger envelope, 0..1
  private readonly level: GainNode;

  private static readonly GATE_TC = 0.008; // ~8 ms, click-free
  private static readonly SMOOTH_TC = 0.02;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
    this.osc = new OscillatorNode(ctx, { type: "square", frequency: 220 });
    this.lfo = new OscillatorNode(ctx, { type: "triangle", frequency: 4 });
    this.depth = new GainNode(ctx, { gain: 500 }); // cents
    this.gate = new GainNode(ctx, { gain: 0 }); // silent until triggered
    this.level = new GainNode(ctx, { gain: 0.8 });

    this.lfo.connect(this.depth).connect(this.osc.detune);
    this.osc.connect(this.gate).connect(this.level);
    this.out = this.level;

    this.osc.start();
    this.lfo.start();
  }

  /** Momentary gate. Ramps to avoid pops on press/release. */
  trigger(on: boolean): void {
    const t = this.ctx.currentTime;
    this.gate.gain.cancelScheduledValues(t);
    this.gate.gain.setTargetAtTime(on ? 1 : 0, t, Siren.GATE_TC);
  }

  setTone(hz: number): void {
    this.osc.frequency.setTargetAtTime(hz, this.ctx.currentTime, Siren.SMOOTH_TC);
  }

  setLfoRate(hz: number): void {
    this.lfo.frequency.setTargetAtTime(hz, this.ctx.currentTime, Siren.SMOOTH_TC);
  }

  setLfoDepth(cents: number): void {
    this.depth.gain.setTargetAtTime(cents, this.ctx.currentTime, Siren.SMOOTH_TC);
  }

  setLevel(v: number): void {
    this.level.gain.setTargetAtTime(v, this.ctx.currentTime, Siren.SMOOTH_TC);
  }

  setWaveform(w: Waveform): void {
    this.osc.type = w;
  }

  setLfoShape(s: LfoShape): void {
    this.lfo.type = s;
  }
}
