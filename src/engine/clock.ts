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
 * A turn runs the guest for about this long. Nothing else happens in the engine meanwhile, and
 * every turn is a call from the object that owns the machine. How much work that is follows the
 * measured rate, within these bounds: code and devices differ a lot in what a unit of work
 * costs, and the first turn after the guest changes from fast code to slow is long.
 */
export const TURN_MS = 8;
const TURN_WORK_MIN = 2_000;
const TURN_WORK_MAX = 2_000_000;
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
  /** How much work a turn is (see TURN_MS). */
  turnWork = 20_000;

  private virtual: number;
  /** The real time that the clock was last told, on the scale of `virtual`. */
  private real: number;
  private origin: number | null = null;

  private cpu: CpuClock | null = null;
  private executing = false;
  /** For the rate: what the guest executed, and for how long, since the rate was last measured. */
  private workMeasured = 0;
  private busyMeasuredMs = 0;
  /** Since the clock was last told the time: what the guest executed, and how long the engine waited. */
  private workThisWindow = 0;
  private waitedMs = 0;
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

  /** The guest starts to execute. */
  beginTurn(): void {
    if (!this.cpu) return;
    this.cpu.clock_begin(this.virtual, this.real, this.msPerInstruction, MAX_AHEAD_MS);
    this.executing = true;
  }

  /** Returns whether the guest executed anything. Work is instructions, and more for slow ones (count_work in Stratum). */
  endTurn(): boolean {
    if (!this.cpu || !this.executing) return false;
    this.virtual = this.cpu.clock_now();
    const work = this.cpu.clock_end();
    this.executing = false;
    this.workThisWindow += work;
    this.instructions += work;
    return work > 0;
  }

  /** The engine waited this long, by its own clock: the guest slept, and time passed without it. */
  waited(ms: number): void {
    this.waitedMs += ms;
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
    const stalledMs = Math.max(0, passed - this.waitedMs - STALL_MS);
    this.origin += stalledMs;
    const elapsed = passed - stalledMs;
    real -= stalledMs;

    if (!this.windowInterrupted && stalledMs === 0) {
      // What the engine did not wait, it computed
      const busy = Math.max(0, elapsed - this.waitedMs);
      this.busyShare += (busy / elapsed - this.busyShare) / 8;

      // The times are whole milliseconds: the rate is taken over many windows
      if (this.workThisWindow > 0) {
        this.workMeasured += this.workThisWindow;
        this.busyMeasuredMs += busy;
      }
      if (this.busyMeasuredMs >= MEASURED_MS) {
        const measured = this.busyMeasuredMs / this.workMeasured;
        this.msPerInstruction = Math.min(Math.max(measured, MS_PER_INSTRUCTION_MIN), MS_PER_INSTRUCTION_MAX);
        this.turnWork = Math.min(Math.max(TURN_MS / this.msPerInstruction, TURN_WORK_MIN), TURN_WORK_MAX);
        this.workMeasured = 0;
        this.busyMeasuredMs = 0;
      }
    }
    this.real = real;
    this.workThisWindow = 0;
    this.waitedMs = 0;
    this.windowInterrupted = false;

    this.virtual = Math.max(this.virtual, real);
  }
}
