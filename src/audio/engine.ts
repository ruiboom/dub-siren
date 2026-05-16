import { Siren } from "./siren.ts";
import { TapeDelay } from "./delay.ts";
import {
  PARAMS,
  DEFAULT_WAVEFORM,
  DEFAULT_LFO_SHAPE,
} from "./params.ts";
import type { ParamId, Waveform, LfoShape } from "./params.ts";

// Owns the single AudioContext and the entire node graph for the page's lifetime.
// The graph is built ONCE (lazily, on the first user gesture — browsers require
// it) and never rebuilt. The UI only ever calls setters here; it never touches
// audio nodes directly. Before audio is started, parameter changes are buffered
// in `store` and applied in full when start() runs.
//
// Signal flow:  siren -> delay -> master -> limiter -> destination
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private siren: Siren | null = null;
  private delay: TapeDelay | null = null;
  private master: GainNode | null = null;

  private readonly store: Record<ParamId, number>;
  private waveform: Waveform = DEFAULT_WAVEFORM;
  private lfoShape: LfoShape = DEFAULT_LFO_SHAPE;
  private gateOn = false;
  private stateListener: ((running: boolean) => void) | null = null;

  constructor() {
    this.store = {} as Record<ParamId, number>;
    for (const id of Object.keys(PARAMS) as ParamId[]) {
      this.store[id] = PARAMS[id].default;
    }
  }

  get started(): boolean {
    return this.ctx !== null;
  }

  /** True only when the AudioContext is actually producing sound. */
  get running(): boolean {
    return this.ctx?.state === "running";
  }

  /** Subscribe to power state. Fires on every change (incl. iOS interruptions). */
  onStateChange(fn: (running: boolean) => void): void {
    this.stateListener = fn;
  }

  /** Build + start the graph. Safe to call repeatedly; resumes if suspended. */
  async start(): Promise<void> {
    if (!this.ctx) {
      // iOS before 16.4 exposes only webkitAudioContext.
      const Ctor: typeof AudioContext =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctor({ latencyHint: "interactive" });
      const siren = new Siren(ctx);
      const delay = new TapeDelay(ctx);
      const master = new GainNode(ctx, { gain: this.store.masterOutput });

      // Safety limiter so runaway self-oscillation saturates instead of
      // damaging speakers/ears. This is protection, not a sound choice.
      const limiter = new DynamicsCompressorNode(ctx, {
        threshold: -6,
        knee: 0,
        ratio: 20,
        attack: 0.003,
        release: 0.25,
      });

      siren.out.connect(delay.input);
      delay.out.connect(master);
      master.connect(limiter).connect(ctx.destination);

      this.ctx = ctx;
      this.siren = siren;
      this.delay = delay;
      this.master = master;

      // Reflect real state: iOS suspends/interrupts the context on lock, calls,
      // the Ring switch, etc., then resumes on the next gesture.
      ctx.onstatechange = () => this.stateListener?.(ctx.state === "running");

      // Flush every buffered parameter + selector into the live graph.
      for (const id of Object.keys(this.store) as ParamId[]) {
        this.apply(id, this.store[id]);
      }
      siren.setWaveform(this.waveform);
      siren.setLfoShape(this.lfoShape);
      if (this.gateOn) siren.trigger(true);
    }
    // Not only "suspended" — iOS also uses "interrupted". resume() can reject
    // when not called from inside a gesture; swallow so the caller can retry.
    if (this.ctx.state !== "running") {
      try {
        await this.ctx.resume();
      } catch {
        /* retried on the next user gesture */
      }
    }
    this.stateListener?.(this.ctx.state === "running");
  }

  setParam(id: ParamId, value: number): void {
    this.store[id] = value;
    if (this.ctx) this.apply(id, value);
  }

  trigger(on: boolean): void {
    this.gateOn = on;
    this.siren?.trigger(on);
  }

  setWaveform(w: Waveform): void {
    this.waveform = w;
    this.siren?.setWaveform(w);
  }

  setLfoShape(s: LfoShape): void {
    this.lfoShape = s;
    this.siren?.setLfoShape(s);
  }

  /**
   * Kill switch for runaway self-oscillation. Stops the siren, zeroes feedback
   * so the loop can't re-bloom, and briefly ducks the master to flush the tail
   * that's already ringing. Feedback stays at 0 — the UI reflects that and the
   * user dials it back up deliberately.
   */
  panic(): void {
    this.gateOn = false;
    this.siren?.trigger(false);
    this.store.delayFeedback = 0;
    this.delay?.setFeedback(0);
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(0, now, 0.01);
      this.master.gain.setTargetAtTime(this.store.masterOutput, now + 0.18, 0.05);
    }
  }

  private apply(id: ParamId, v: number): void {
    const siren = this.siren;
    const delay = this.delay;
    const master = this.master;
    const ctx = this.ctx;
    if (!siren || !delay || !master || !ctx) return;

    switch (id) {
      case "sirenTone":
        siren.setTone(v);
        break;
      case "sirenLfoRate":
        siren.setLfoRate(v);
        break;
      case "sirenLfoDepth":
        siren.setLfoDepth(v);
        break;
      case "sirenLevel":
        siren.setLevel(v);
        break;
      case "delayTime":
        delay.setTime(v);
        break;
      case "delayFeedback":
        delay.setFeedback(v);
        break;
      case "delayTone":
        delay.setTone(v);
        break;
      case "delayMix":
        delay.setMix(v);
        break;
      case "delayWow":
        delay.setWow(v);
        break;
      case "masterOutput":
        master.gain.setTargetAtTime(v, ctx.currentTime, 0.02);
        break;
    }
  }
}
