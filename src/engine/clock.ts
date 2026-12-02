// The clock of the emulated hardware.
//
// Nothing here can read real time. In an engine, Date.now() and performance.now() stand still
// while it computes; a timer moves them by its own delay and an I/O wait by the wait. The
// Durable Object that owns the machine tells the time with every turn, but in the loop that runs
// a machine its clock is hardly better: it creeps by a millisecond or two per turn and catches
// up with real time every second or two (measured on Cloudflare, 2026-12-01; AGENTS.md lists
// what does not make it catch up). So the time that is told is never ahead of real time, and now
// and then it is real time.
//
// So the clock of a machine runs by itself. Guest time is the work of the cpu times a rate, plus
// what the guest slept. The rate is measured between two moments at which the told time was real
// time. From what it is told the clock also learns how far it is off, and it makes up for that
// by running a little faster or slower. It is not set, unless it is far behind: a guest that
// sees its time stand still and jump gets its delays wrong. GRUB measures the cpu's counter
// against the timer for about a millisecond; with a clock that was held to the told time, the
// ten seconds of its menu took 40 to 250.

/**
 * An interpreted instruction takes about this many times as long as a compiled one (77 against
 * 825 million instructions per second for an OpenBSD boot under Node; most of a guest's work lies
 * between). The cpu says how much of its work it interpreted, so the clock follows a change from
 * one kind of code to the other with the next run and not a measurement later.
 */
const INTERPRETED_COST = 8;
/** Milliseconds per compiled instruction: between 5 and 1000 million of them per second. */
const RATE_MIN = 1e-6;
const RATE_MAX = 2e-4;
const RATE_START = 5e-6;
/** A measurement moves the rate by this share of the ratio. The first one sets it. */
const RATE_GAIN = 0.5;
/**
 * A fix is a call at which the told time is real time. It is one where the told time has just
 * caught up (a step of CAUGHT_UP_MS). Should the told time ever move with every call, there is
 * no such step: then, among the calls of FIX_SPAN_MS of guest time, it is the one at which the
 * told time was furthest ahead of the clock's own count, if it moved at all there (MOVED_MS).
 * The rate is measured between two fixes that are RATE_SPAN_MS apart, if the guest executed for
 * RATE_BUSY_SHARE of the time between them. What is left of a span after the sleeps is not only
 * the guest: sleeps take longer than they say, and the engine saves the machine meanwhile. Of a
 * span that an idle Linux slept 55 % of, the rest gave 0.4 million instructions per second, and
 * no later span corrected that.
 */
const CAUGHT_UP_MS = 100;
const FIX_SPAN_MS = 1500;
const MOVED_MS = 10;
const RATE_SPAN_MS = 500;
const RATE_BUSY_SHARE = 0.75;
/**
 * The clock makes up for what it is off by running faster or slower: by the share that the
 * difference is of CATCH_UP_MS, within these bounds. It is set only when it is more than SET_MS
 * behind the told time. When it is AHEAD_MAX_MS ahead of that, the rate is far off: it stands still.
 */
const CATCH_UP_MS = 1000;
const SLEW_MIN = 0.5;
const SLEW_MAX = 2;
const SET_MS = 1000;
const AHEAD_MAX_MS = 3000;
/**
 * How much work the cpu is given follows the rate, within these bounds: code and devices differ
 * a lot in what a unit of work costs, and the engine cannot tell how long a run took.
 */
const RUN_WORK_MIN = 2_000;
const TURN_WORK_MAX = 6_000_000;
/**
 * A machine that was not called for longer than this does not see the time that passed. A guest
 * takes such a step of its clock for a hang of its own (a Linux kernel reported soft lockups of
 * 23 s and gave up on its boot medium). A turn that takes long is no stall: the guest executed.
 */
const STALL_MS = 5_000;
/** The cpu's clock has a limit of its own, which this clock does not use (see clock_begin in Stratum). */
const NO_LIMIT_MS = 1e12;

/** What the clock needs of the cpu: its clock for one run (clock_begin in Stratum), and how much it interpreted. */
export interface CpuClock {
  clock_begin(now: number, real: number, msPerWork: number, maxAhead: number): void;
  clock_now(): number;
  clock_end(): number;
  get_interpreted_work(): number;
}

/** A call at which the time was told, and what the machine had done by then. */
interface Told {
  told: number;
  /** How far the told time was ahead of the clock's own count. */
  lead: number;
  /** By how much the told time had moved since the call before. */
  step: number;
  effort: number;
  idle: number;
  instructions: number;
}

export class Clock {
  /** How often the time was told. */
  ticks = 0;
  instructions = 0;
  /** The share of the time in which the engine computed, and the speed of the guest then, from fix to fix. */
  busyShare = 0;
  instructionsPerSecond = 1000 / (RATE_START * INTERPRETED_COST);

  /** Guest time. */
  private virtual: number;
  /** Guest time as the clock counts it, without what it made up. */
  private counted: number;
  /** The time that was told last, on the scale of guest time. */
  private told: number;
  private origin: number | null = null;

  /** Milliseconds per compiled instruction, and whether that was ever measured. */
  private rate = RATE_START;
  private measured = false;
  /** Of the work of the last run, the share that was interpreted. */
  private interpretedShare = 1;
  /** Work, in compiled instructions (see INTERPRETED_COST), and time that the guest slept or the engine waited. */
  private effort = 0;
  private idle = 0;
  private idleAtCall = 0;

  /**
   * How far real time is ahead of the clock's own count, as far as the clock knows: what the
   * last fix said, or more if the told time was further ahead since. Real time is never less
   * than the time that is told.
   */
  private lead = 0;
  /** The fix that the rate is measured from next. */
  private fix: Told | null = null;
  /** The span that runs (see FIX_SPAN_MS): its call with the largest lead, and whether a fix fell into it. */
  private best: Told | null = null;
  private spanStart: number;
  private spanHasFix = false;

  private cpu: CpuClock | null = null;
  private executing = false;
  /** See `alone`. */
  private toldCounts = true;
  private runMsPerInstruction = 0;
  private interpretedBefore = 0;

  /** The clock starts at `startMs`: a machine that continues from a checkpoint continues its time. */
  constructor(startMs: number) {
    this.virtual = startMs;
    this.counted = startMs;
    this.told = startMs;
    this.spanStart = startMs;
  }

  attach(cpu: CpuClock): void {
    this.cpu = cpu;
  }

  /** Milliseconds that the machine has run. Never goes back. */
  readonly now = (): number => (this.executing && this.cpu ? this.cpu.clock_now() : this.virtual);

  /** What an instruction takes, for the kind of code that the guest ran last. */
  get msPerInstruction(): number {
    return this.rate * (1 + (INTERPRETED_COST - 1) * this.interpretedShare);
  }

  /** The work that the cpu does in `ms`. */
  workIn(ms: number): number {
    return Math.round(Math.min(Math.max(ms / this.msPerInstruction, RUN_WORK_MIN), TURN_WORK_MAX));
  }

  /** The guest starts to execute. */
  beginRun(): void {
    if (!this.cpu) return;
    this.runMsPerInstruction = this.msPerInstruction;
    this.interpretedBefore = this.cpu.get_interpreted_work();
    this.cpu.clock_begin(this.virtual, this.virtual, this.runMsPerInstruction * this.pace(), NO_LIMIT_MS);
    this.executing = true;
  }

  /** Returns the work that the guest did: instructions, and more for slow ones (count_work in Stratum). */
  endRun(): number {
    if (!this.cpu || !this.executing) return 0;
    this.virtual = this.cpu.clock_now();
    const work = this.cpu.clock_end();
    this.executing = false;
    const interpreted = Math.min(Math.max(this.cpu.get_interpreted_work() - this.interpretedBefore, 0), work);
    this.instructions += work;
    this.effort += work + (INTERPRETED_COST - 1) * interpreted;
    this.counted += work * this.runMsPerInstruction;
    // A run of a few instructions says little about the code that follows
    if (work >= RUN_WORK_MIN) this.interpretedShare = interpreted / work;
    return work;
  }

  /**
   * While something else than the guest takes the time of the engine, the told time says
   * nothing about the guest: the clock runs on its own count alone. That is so while a
   * snapshot is copied beside the machine: the copy computes between and inside the runs, for
   * seconds in all, and the guest waits for memory inside a run. A clock that took that time
   * for the guest's measured 0 to 5 million instructions per second and gave the guest as
   * little work for half a minute after (2026-12-02).
   */
  set alone(alone: boolean) {
    this.toldCounts = !alone;
    this.interrupted();
  }

  /** The engine waited this long for its storage: time passed without the guest. */
  waited(ms: number): void {
    this.pass(ms);
  }

  /** The guest slept for this long, until a timer of the engine. */
  slept(ms: number): void {
    this.pass(ms);
  }

  private pass(ms: number): void {
    this.idle += ms;
    this.counted += ms;
    this.virtual += ms * this.pace();
  }

  /** The machine stood still until the real time `realNow`: no time has passed for it. */
  resume(realNow: number): void {
    this.origin = realNow - this.told;
    this.interrupted();
  }

  /**
   * The engine did something else than run the guest or wait: it saved the machine. The time
   * around it says nothing about the speed of the guest.
   */
  interrupted(): void {
    this.fix = null;
    this.best = null;
    this.spanStart = this.counted;
    this.spanHasFix = false;
  }

  /** The time as the owner of the machine has it: not ahead of real time (see the top of this file). */
  sync(realNow: number): void {
    this.ticks++;
    if (!this.toldCounts) {
      // The told time stays where the clock is: nothing of this stretch is made up for later
      this.origin = realNow - this.virtual;
      this.told = this.virtual;
      this.lead = this.virtual - this.counted;
      this.idleAtCall = this.idle;
      return;
    }
    this.origin ??= realNow - this.virtual;
    let told = realNow - this.origin;

    // More than the guest slept and a turn takes: the machine was not called. The clock leaves it out
    const idleSince = this.idle - this.idleAtCall;
    this.idleAtCall = this.idle;
    const stalled = Math.max(0, told - this.told - idleSince - STALL_MS);
    if (stalled > 0) {
      this.origin += stalled;
      told -= stalled;
      this.interrupted();
    }
    const step = Math.max(0, told - this.told);
    this.told += step;

    const call: Told = {
      told: this.told,
      lead: this.told - this.counted,
      step,
      effort: this.effort,
      idle: this.idle,
      instructions: this.instructions,
    };
    if (call.lead > this.lead) this.lead = call.lead;
    if (step >= CAUGHT_UP_MS) {
      this.fixed(call);
      this.spanHasFix = true;
    }
    if (!this.best || call.lead > this.best.lead) this.best = call;
    if (this.counted - this.spanStart >= FIX_SPAN_MS) {
      if (!this.spanHasFix && this.best.step >= MOVED_MS) this.fixed(this.best);
      this.best = null;
      this.spanStart = this.counted;
      this.spanHasFix = false;
    }

    // What the clock takes real time to be can be wrong, and the told time cannot be ahead of it
    if (this.told - this.virtual > SET_MS) this.virtual = this.told - SET_MS;
  }

  /** At the call `at`, the told time was real time. */
  private fixed(at: Told): void {
    this.lead = at.lead;
    if (!this.fix) this.fix = at;
    else if (at.told - this.fix.told >= RATE_SPAN_MS) {
      this.measure(this.fix, at);
      this.fix = at;
    }
  }

  /** The rate, from what the machine did between two fixes. */
  private measure(from: Told, to: Told): void {
    const span = to.told - from.told;
    const busy = Math.max(0, span - (to.idle - from.idle));
    const effort = to.effort - from.effort;
    this.busyShare = Math.min(busy / span, 1);
    if (effort <= 0 || busy < RATE_BUSY_SHARE * span) return;
    this.instructionsPerSecond = ((to.instructions - from.instructions) / busy) * 1000;
    const rate = Math.min(Math.max(busy / effort, RATE_MIN), RATE_MAX);
    // By ratio: the rate comes back from a tenth as fast as it falls to a tenth
    this.rate *= (rate / this.rate) ** (this.measured ? RATE_GAIN : 1);
    this.measured = true;
  }

  /** How far guest time is behind real time, as far as the clock knows; negative if it is ahead. */
  private behind(): number {
    return this.counted + this.lead - this.virtual;
  }

  /** How fast guest time runs against the clock's own count. */
  private pace(): number {
    if (this.virtual - this.told >= AHEAD_MAX_MS) return 0;
    return Math.min(Math.max(1 + this.behind() / CATCH_UP_MS, SLEW_MIN), SLEW_MAX);
  }
}
