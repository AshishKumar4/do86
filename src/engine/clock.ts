// The clock of the emulated hardware.
//
// An engine has no clock to read: Date.now() and performance.now() stand still while it
// computes, and its timers fire in the order of that standing clock, so that an interval timer
// starves while the guest executes (measured on Cloudflare, 2026-11-30). What an engine can
// measure is how long it waited. Real time comes from outside: the Durable Object that owns the
// machine waits while the engine computes, so after each call into the engine its clock shows
// the time that really passed. It tells the engine that time again and again (sync). In between
// the clock moves with the guest: by the instructions that it executes, at the rate that the
// times show, and by the time that it sleeps.

/** Guests between 1 thousand and 2 billion instructions per second. */
const MS_PER_INSTRUCTION_MIN = 5e-7;
const MS_PER_INSTRUCTION_MAX = 1e-3;
/** The machine wants to be told the time again after this long. */
export const SYNC_INTERVAL_MS = 30;
/** The clock is never behind the real time that it was last told, and never further ahead than this. */
const MAX_AHEAD_MS = 3 * SYNC_INTERVAL_MS;

export class Clock {
  /** Milliseconds per instruction, as measured. Port and device access makes some much slower. */
  msPerInstruction = 1e-4;
  /** How often real time was told. */
  ticks = 0;
  instructions = 0;
  /** About how long ago real time was told, in milliseconds. */
  sinceSync = 0;

  private virtual = 0;
  /** Real time at the last tick, on the scale of `virtual`. */
  private real = 0;
  private origin: number | null = null;

  private lastCount = 0;
  private executing = false;
  private instructionsThisTick = 0;
  /** The guest has nothing to do until its next turn. */
  private sleeping = false;
  private sleepingSince = 0;
  private sleptThisTick = false;

  /** `readCounter` is the number of instructions executed, modulo 2^32. */
  constructor(private readonly readCounter: () => number) {
    this.lastCount = readCounter();
  }

  /** Milliseconds since the machine started. Never goes back. */
  readonly now = (): number => {
    if (this.executing) {
      const count = this.readCounter();
      // The counter starts again when the guest resets the cpu
      const executed = count >= this.lastCount ? count - this.lastCount : 0;
      this.lastCount = count;
      this.instructionsThisTick += executed;
      this.instructions += executed;
      this.advance(executed * this.msPerInstruction);
    }
    return this.virtual;
  };

  /** The guest starts to execute. */
  beginTurn(): void {
    this.wake();
    this.lastCount = this.readCounter();
    this.executing = true;
  }

  /** `sleeping`: the guest has nothing to do until its next turn. */
  endTurn(sleeping: boolean): void {
    this.now();
    this.executing = false;
    this.sleeping = sleeping;
    this.sleepingSince = performance.now();
  }

  /** The real time, in milliseconds, from a host whose clock moves. */
  sync(realNow: number): void {
    this.ticks++;
    this.origin ??= realNow - this.virtual;
    const real = realNow - this.origin;
    const sleeping = this.sleeping;
    this.wake();
    this.sleeping = sleeping;

    // The rate shows where the guest executed from one tick to the next
    if (!this.sleptThisTick && this.instructionsThisTick > 0 && real > this.real) {
      const measured = (real - this.real) / this.instructionsThisTick;
      this.msPerInstruction += (Math.min(Math.max(measured, MS_PER_INSTRUCTION_MIN), MS_PER_INSTRUCTION_MAX) - this.msPerInstruction) / 2;
    }
    this.real = real;
    this.instructionsThisTick = 0;
    this.sleptThisTick = sleeping;

    this.virtual = Math.max(this.virtual, real);
    this.sinceSync = 0;
  }

  /** The clock slows down as it gets ahead of the real time that it was told, and stops at the limit. */
  private advance(ms: number): void {
    this.sinceSync += ms;
    const slew = Math.max(1 - (this.virtual - this.real) / MAX_AHEAD_MS, 0);
    this.virtual = Math.min(this.virtual + ms * slew, Math.max(this.virtual, this.real + MAX_AHEAD_MS));
  }

  /** Count the time that the guest slept: while it waits, the clock of the engine does move. */
  private wake(): void {
    if (!this.sleeping) return;
    const now = performance.now();
    this.advance(now - this.sleepingSince);
    this.sleepingSince = now;
    this.sleptThisTick = true;
    this.sleeping = false;
  }
}
