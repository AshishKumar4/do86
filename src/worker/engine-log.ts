// How the invocations of an engine end, and what it logs. An engine is loaded code: without
// this, nothing of it would show. Failures are kept with the machine (MachineDO.note), because
// the log of the worker is sampled.

import { WorkerEntrypoint } from "cloudflare:workers";
import type { Env } from "./env";

export class EngineLog extends WorkerEntrypoint<Env, { machine: string }> {
  override async tail(events: TraceItem[]): Promise<void> {
    const { machine } = this.ctx.props;
    const failures: string[] = [];

    for (const event of events) {
      for (const log of event.logs) {
        console.log(`engine ${machine}: ${JSON.stringify(log.message)}`);
        // What the engine warns of is kept with the machine: a wait that took long, for one
        if (log.level === "warn" && Array.isArray(log.message)) failures.push(log.message.map(String).join(" "));
      }
      for (const exception of event.exceptions) failures.push(`${exception.name}: ${exception.message}`);
      if (event.outcome !== "ok") {
        const call = event.event;
        const kind = call && "rpcMethod" in call ? call.rpcMethod : call && "request" in call ? "fetch" : "other";
        failures.push(`${kind} ended as ${event.outcome} after ${event.cpuTime} ms of cpu in ${event.wallTime} ms`);
      }
    }
    if (failures.length > 0) await this.env.MACHINES.getByName(machine).note(failures);
  }
}
