import type { MachineDO } from "./machine";

export interface Env {
  MACHINES: DurableObjectNamespace<MachineDO>;
  LOADER: WorkerLoader;
  /** Images under images/, modules of the JIT under jit/. */
  BUCKET: R2Bucket;
  ASSETS: Fetcher;
}
