// The clock of the emulated hardware.
//
// In a Worker the real clock stands still while code runs and moves on only when the code
// waits for I/O. The guest would see no time pass during a whole turn of execution. So inside a
// turn, time is derived from the instructions that ran: the clock moves at the rate that makes
// it meet the real clock at the end of the turn. Between turns it follows the real clock.

/** The clock is set to the real time when it is this far behind. */
const MAX_LAG_MS = 25;

export class Clock {
  private virtual = performance.now();
  private readCounter: () => number = () => 0;
  private lastCount = 0;
  private msPerInstruction = 0;
  private inTurn = false;

  /** `readCounter` is the number of instructions executed, modulo 2^32. */
  attach(readCounter: () => number): void {
    this.readCounter = readCounter;
    this.lastCount = readCounter();
  }

  /** Milliseconds. Never goes back. */
  readonly now = (): number => {
    if (this.inTurn) {
      const count = this.readCounter();
      this.virtual += ((count - this.lastCount) >>> 0) * this.msPerInstruction;
      this.lastCount = count;
    } else {
      this.virtual = Math.max(this.virtual, performance.now());
    }
    return this.virtual;
  };

  /** A turn of about `instructions` instructions starts and is expected to take `expectedMs`. */
  beginTurn(instructions: number, expectedMs: number): void {
    const real = performance.now();
    this.virtual = Math.max(this.virtual, real - MAX_LAG_MS);
    this.lastCount = this.readCounter();

    const nominal = expectedMs / instructions;
    const toMeetRealClock = (real + expectedMs - this.virtual) / instructions;
    // Time always moves while the guest executes, and never much faster than it should
    this.msPerInstruction = Math.min(Math.max(toMeetRealClock, nominal / 8), nominal * 4);
    this.inTurn = true;
  }

  endTurn(): void {
    this.now();
    this.inTurn = false;
  }
}
