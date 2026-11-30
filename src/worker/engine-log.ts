// What the engine of a machine logs, and how its invocations end, goes to the log of this
// worker. An engine is loaded code: without this, nothing of it would show.

import { WorkerEntrypoint } from "cloudflare:workers";
import type { Env } from "./env";

export class EngineLog extends WorkerEntrypoint<Env, { machine: string }> {
  override tail(events: TraceItem[]): void {
    for (const event of events) {
      for (const log of event.logs) console.log(`engine ${this.ctx.props.machine}: ${JSON.stringify(log.message)}`);
      for (const exception of event.exceptions) {
        console.error(`engine ${this.ctx.props.machine}: ${exception.name}: ${exception.message}`);
      }
      if (event.outcome !== "ok") {
        const call = event.event;
        const kind = call && "rpcMethod" in call ? call.rpcMethod : call && "request" in call ? "fetch" : "other";
        console.error(
          `engine ${this.ctx.props.machine}: an invocation (${kind}) ended as ${event.outcome} after ${event.cpuTime} ms of cpu in ${event.wallTime} ms`,
        );
      }
    }
  }
}
