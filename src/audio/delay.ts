// Tape-echo emulation, not a clean digital delay. Three things make it "dub":
//   1. The feedback loop is filtered (HPF + LPF) so each repeat gets darker and
//      thinner and recedes into the distance.
//   2. Feedback is allowed past unity; a tanh soft-clip in the loop turns runaway
//      feedback into bounded self-oscillation instead of a blowup.
//   3. A slow LFO wobbles delayTime for tape wow/flutter.
// Note: setTime() deliberately does NOT ramp delayTime — the instantaneous jump
// is what produces the signature dub pitch-dive when you ride the Time knob.
export class TapeDelay {
  readonly input: GainNode;
  readonly out: GainNode;

  private readonly ctx: AudioContext;
  private readonly delay: DelayNode;
  private readonly feedback: GainNode;
  private readonly shaper: WaveShaperNode;
  private readonly hpf: BiquadFilterNode;
  private readonly lpf: BiquadFilterNode;
  private readonly dry: GainNode;
  private readonly wet: GainNode;
  private readonly wow: OscillatorNode;
  private readonly wowDepth: GainNode;

  private static readonly SMOOTH_TC = 0.02;
  private static readonly MAX_DELAY = 2.5; // s; covers max Time + wow + headroom

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
    this.input = new GainNode(ctx);
    this.out = new GainNode(ctx);
    this.delay = new DelayNode(ctx, { maxDelayTime: TapeDelay.MAX_DELAY, delayTime: 0.35 });
    this.feedback = new GainNode(ctx, { gain: 0.45 });
    this.shaper = new WaveShaperNode(ctx, { curve: TapeDelay.makeSaturationCurve(), oversample: "4x" });
    this.hpf = new BiquadFilterNode(ctx, { type: "highpass", frequency: 150 });
    this.lpf = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 3500 });
    this.dry = new GainNode(ctx);
    this.wet = new GainNode(ctx);
    this.wow = new OscillatorNode(ctx, { type: "sine", frequency: 0.8 });
    this.wowDepth = new GainNode(ctx, { gain: 0.0005 }); // seconds of modulation

    // Dry path.
    this.input.connect(this.dry).connect(this.out);
    // Wet path.
    this.input.connect(this.delay);
    this.delay.connect(this.wet).connect(this.out);
    // Filtered, saturated feedback loop.
    this.delay.connect(this.shaper).connect(this.hpf).connect(this.lpf).connect(this.feedback);
    this.feedback.connect(this.delay);
    // Tape wow/flutter modulates the delay time.
    this.wow.connect(this.wowDepth).connect(this.delay.delayTime);

    this.setMix(0.35);
    this.wow.start();
  }

  /** Intentionally NOT ramped — see class note (preserves the dub pitch-dive). */
  setTime(seconds: number): void {
    this.delay.delayTime.setValueAtTime(seconds, this.ctx.currentTime);
  }

  setFeedback(amount: number): void {
    this.feedback.gain.setTargetAtTime(amount, this.ctx.currentTime, TapeDelay.SMOOTH_TC);
  }

  /** 0 = dark/distant (narrow band, recedes fast), 1 = open/bright. */
  setTone(t: number): void {
    const now = this.ctx.currentTime;
    const lpfHz = 700 * Math.pow(12000 / 700, t); // 700 Hz .. 12 kHz
    const hpfHz = 350 * Math.pow(50 / 350, t); // 350 Hz .. 50 Hz
    this.lpf.frequency.setTargetAtTime(lpfHz, now, TapeDelay.SMOOTH_TC);
    this.hpf.frequency.setTargetAtTime(hpfHz, now, TapeDelay.SMOOTH_TC);
  }

  /** Equal-power dry/wet crossfade. 0 = dry, 1 = wet. */
  setMix(mix: number): void {
    const now = this.ctx.currentTime;
    this.dry.gain.setTargetAtTime(Math.cos((mix * Math.PI) / 2), now, TapeDelay.SMOOTH_TC);
    this.wet.gain.setTargetAtTime(Math.sin((mix * Math.PI) / 2), now, TapeDelay.SMOOTH_TC);
  }

  /** 0..1 -> up to ~3.5 ms of delay-time wobble. */
  setWow(amount: number): void {
    this.wowDepth.gain.setTargetAtTime(amount * 0.0035, this.ctx.currentTime, TapeDelay.SMOOTH_TC);
  }

  private static makeSaturationCurve(): Float32Array {
    const n = 1024;
    const curve = new Float32Array(n);
    const k = 2.2;
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      curve[i] = Math.tanh(k * x) / Math.tanh(k);
    }
    return curve;
  }
}
