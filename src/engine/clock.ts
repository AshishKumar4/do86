// The clock of the emulated hardware.
//
// An engine has no clock to read: Date.now() and performance.now() stand still while it
// computes. A timer moves them by its own delay and an I/O wait by the wait, so a timer that is
// set after a computation is due at once, and an engine that chains timers never pauses
// (measured on Cloudflare, 2026-11-30). Real time comes from outside: the Durable Object that
// owns the machine calls the engine for every turn of the guest and waits for it, so its clock
// shows the time that really passed, and it tells the engine with each call (sync). Between two
// calls the engine executed, except for what it says it waited. Within a turn the clock is the
// cpu's: it moves with the work that the guest does, at the rate that the calls show.

/** Guests between 1 thousand and 500 million instructions per second. */
const MS_PER_INSTRUCTION_MIN = 2e-6;
const MS_PER_INSTRUCTION_MAX = 1e-3;
/** The rate is measured over at least this much time in which the guest executed. */
const MEASURED_MS = 20;
/**
 * How much work the cpu is given follows the measured rate, within these bounds: code and
 * devices differ a lot in what a unit of work costs, and the engine cannot tell how long a run
 * took. The first turn after the guest changes from fast code to slow is long: at most this
 * much work at the speed of the slow code.
 */
const RUN_WORK_MIN = 2_000;
const TURN_WORK_MAX = 6_000_000;
/** The clock is never behind the real time that it was last told, and never further ahead than this. */
const MAX_AHEAD_MS = 90;
/**
 * A machine that was not called for longer than this does not see the time that passed. A guest
 * takes such a step of its clock for a hang of its own (a Linux kernel reported soft lockups of
 * 23 s and gave up on its boot medium). A turn that takes long is no stall: the guest executed.
 */
const STALL_MS = 5_000;

/** The clock of the cpu for one run of it (see clock_begin in Stratum). */
export interface CpuClock {
  clock_begin(now: number, real: number, msPerWork: number, maxAhead: number): void;
  clock_now(): number;
  clock_end(): number;
}

export class Clock {
  /** Milliseconds per instruction, as measured last. */
  msPerInstruction = 1e-4;
  /** How often real time was told. */
  ticks = 0;
  instructions = 0;
  /** The share of the time that the engine computed lately. */
  busyShare = 0;

  private virtual: number;
  /** The real time that the clock was last told, on the scale of `virtual`. */
  private real: number;
  private origin: number | null = null;

  private cpu: CpuClock | null = null;
  private executing = false;
  /** For the rate: what the guest executed, and for how long, since the rate was last measured. */
  private workMeasured = 0;
  private busyMeasuredMs = 0;
  /**
   * Since the clock was last told the time: what the guest executed, how long the engine waited
   * for its storage, and how long the guest slept by the timers of the engine.
   */
  private workThisWindow = 0;
  private waitedMs = 0;
  private sleptMs = 0;
  /** Something happened since then that was neither (see interrupted). */
  private windowInterrupted = false;

  /** The clock starts at `startMs`: a machine that continues from a checkpoint continues its time. */
  constructor(startMs: number) {
    this.virtual = startMs;
    this.real = startMs;
  }

  attach(cpu: CpuClock): void {
    this.cpu = cpu;
  }

  /** Milliseconds that the machine has run. Never goes back. */
  readonly now = (): number => (this.executing && this.cpu ? this.cpu.clock_now() : this.virtual);

  /** The work that the cpu does in `ms`, at the rate that was measured. */
  workIn(ms: number): number {
    return Math.round(Math.min(Math.max(ms / this.msPerInstruction, RUN_WORK_MIN), TURN_WORK_MAX));
  }

  /** The guest starts to execute. */
  beginRun(): void {
    if (!this.cpu) return;
    this.cpu.clock_begin(this.virtual, this.real, this.msPerInstruction, MAX_AHEAD_MS);
    this.executing = true;
  }

  /** Returns the work that the guest did: instructions, and more for slow ones (count_work in Stratum). */
  endRun(): number {
    if (!this.cpu || !this.executing) return 0;
    this.virtual = this.cpu.clock_now();
    const work = this.cpu.clock_end();
    this.executing = false;
    this.workThisWindow += work;
    this.instructions += work;
    return work;
  }

  /** The engine waited this long for its storage, which its clock measures: time passed without the guest. */
  waited(ms: number): void {
    this.waitedMs += ms;
    this.pass(ms);
  }

  /**
   * The guest slept until a timer of the engine of `ms`. Such a timer fires early in real time,
   * by an amount that the engine cannot know (50 ms took 40, and 23 beside a running guest). So
   * a window with a sleep in it says nothing about the speed of the guest.
   */
  slept(ms: number): void {
    this.sleptMs += ms;
    this.pass(ms);
  }

  private pass(ms: number): void {
    this.virtual = Math.min(this.virtual + ms, Math.max(this.virtual, this.real + MAX_AHEAD_MS));
  }

  /** The machine stood still until the real time `realNow`: no time has passed for it. */
  resume(realNow: number): void {
    this.origin = realNow - this.real;
    this.windowInterrupted = true;
  }

  /**
   * The machine did something else than execute or sleep: it saved itself or waited for storage.
   * The time since the clock was last told the time says nothing about the speed of the guest.
   */
  interrupted(): void {
    this.windowInterrupted = true;
  }

  /** The real time, in milliseconds, from a host whose clock moves. */
  sync(realNow: number): void {
    this.ticks++;
    this.origin ??= realNow - this.virtual;
    let real = realNow - this.origin;

    // The time that is told has steps, and several turns fit into one: a window lasts until
    // the time has moved
    const passed = real - this.real;
    if (passed <= 0) return;
    // What is more than a turn and the sleep of the guest is a stall: the clock leaves it out
    const idleMs = this.waitedMs + this.sleptMs;
    const stalledMs = Math.max(0, passed - idleMs - STALL_MS);
    this.origin += stalledMs;
    const elapsed = passed - stalledMs;
    real -= stalledMs;

    if (!this.windowInterrupted && stalledMs === 0) {
      // What the engine did not wait, it computed
      const busy = Math.max(0, elapsed - idleMs);
      this.busyShare += (busy / elapsed - this.busyShare) / 8;

      // The times are whole milliseconds: the rate is taken over many windows
      if (this.workThisWindow > 0 && this.sleptMs === 0) {
        this.workMeasured += this.workThisWindow;
        this.busyMeasuredMs += busy;
      }
      if (this.busyMeasuredMs >= MEASURED_MS) {
        const measured = this.busyMeasuredMs / this.workMeasured;
        this.msPerInstruction = Math.min(Math.max(measured, MS_PER_INSTRUCTION_MIN), MS_PER_INSTRUCTION_MAX);
        this.workMeasured = 0;
        this.busyMeasuredMs = 0;
      }
    }
    this.real = real;
    this.workThisWindow = 0;
    this.waitedMs = 0;
    this.sleptMs = 0;
    this.windowInterrupted = false;

    this.virtual = Math.max(this.virtual, real);
  }
}
