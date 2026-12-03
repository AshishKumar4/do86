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
  /** Modules of the JIT from earlier runs, by the SHA-256 of their bytes in hex, each with its size as WebAssembly. */
  export const modules: ReadonlyMap<string, { module: WebAssembly.Module; bytes: number }>;
  /** What each of them was generated from: the key of the unit, and as page offsets its entry points and where its blocks begin. */
  export const shapes: ReadonlyArray<readonly [keyLow: number, keyHigh: number, entryPoints: readonly number[], blocks: readonly number[]]>;
  /** The size of all of them as WebAssembly. One that has run takes several times its size in memory. */
  export const bytes: number;
  /** A name for these modules: the same name, the same modules. */
  export const selection: string;
}

declare namespace Cloudflare {
  interface GlobalProps {
    mainModule: typeof import("./worker/index");
    durableNamespaces: "MachineDO";
  }
}
