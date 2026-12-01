// Modules that are not TypeScript.

// What scripts/build.ts puts into dist/engine, for the worker to load as the engine of a machine
declare module "*/engine.txt" {
  const code: string;
  export default code;
}

declare module "*/manifest.json" {
  /** Changes when the engine or the emulator does. */
  export const id: string;
  /**
   * How a snapshot is written: the version of the state that the emulator saves, the form of
   * guest RAM in the store, and the BIOS files. A snapshot is of use to every engine with the
   * same format, whatever build of the emulator it has.
   */
  export const snapshotFormat: string;
}

declare module "*.bin" {
  const data: ArrayBuffer;
  export default data;
}

// What the worker puts next to the engine when it loads it (src/worker/machine.ts)
declare module "*/v86.wasm" {
  const module: WebAssembly.Module;
  export default module;
}

declare module "*/jit-modules.js" {
  /** Modules of the JIT from earlier runs, by the SHA-256 of their bytes in hex. */
  export const modules: ReadonlyMap<string, WebAssembly.Module>;
  /** The entry points that each of them was generated from: key of the unit, page offsets. */
  export const entryPoints: ReadonlyArray<readonly [keyLow: number, keyHigh: number, offsets: readonly number[]]>;
  /** The size of all of them as WebAssembly. Compiled they take several times as much memory. */
  export const bytes: number;
}

declare namespace Cloudflare {
  interface GlobalProps {
    mainModule: typeof import("./worker/index");
    durableNamespaces: "MachineDO";
  }
}
