import type { MachineDO } from "./machine";

export interface Env {
  MACHINES: DurableObjectNamespace<MachineDO>;
  LOADER: WorkerLoader;
  /** Images under images/, modules of the JIT under jit/. */
  BUCKET: R2Bucket;
  ASSETS: Fetcher;
  /** The deployed version of this worker. */
  VERSION: WorkerVersionMetadata;
  /** Who presents this may publish snapshots. Without it, nobody may. */
  ADMIN_TOKEN?: string;
}
