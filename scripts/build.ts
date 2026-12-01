// Builds what wrangler deploys: the engine that the worker loads for each machine (dist/engine)
// and the pages (dist/client). Wrangler bundles the worker itself.

import { createHash } from "node:crypto";
import { cp, mkdir, rm } from "node:fs/promises";
import { build } from "esbuild";
import { RAM_FORMAT } from "../src/shared/formats";
import { STATE_VERSION } from "../vendor/stratum/libv86.mjs";

const root = new URL("..", import.meta.url).pathname;
const vendor = `${root}vendor/stratum`;
const engine = `${root}dist/engine`;
const client = `${root}dist/client`;

await rm(`${root}dist`, { recursive: true, force: true });
await mkdir(engine, { recursive: true });
await mkdir(client, { recursive: true });

// The engine is one module. What it imports besides itself, the worker supplies when it loads it
// (src/worker/machine.ts).
await build({
  entryPoints: [`${root}src/engine/index.ts`],
  outfile: `${engine}/engine.txt`,
  bundle: true,
  format: "esm",
  target: "esnext",
  platform: "browser",
  external: ["cloudflare:*", "node:*", "fs", "crypto", "perf_hooks", "./v86.wasm", "./seabios.bin", "./vgabios.bin", "./jit-modules.js"],
  logLevel: "warning",
});
await cp(`${vendor}/v86.wasm`, `${engine}/v86.bin`);
await cp(`${vendor}/seabios.bin`, `${engine}/seabios.bin`);
await cp(`${vendor}/vgabios.bin`, `${engine}/vgabios.bin`);

async function digest(files: string[]): Promise<string> {
  const hash = createHash("sha256");
  for (const file of files) hash.update(await Bun.file(file).bytes());
  return hash.digest("hex").slice(0, 16);
}
await Bun.write(
  `${engine}/manifest.json`,
  JSON.stringify({
    id: await digest(["engine.txt", "v86.bin", "seabios.bin", "vgabios.bin"].map((file) => `${engine}/${file}`)),
    // A snapshot has the BIOS of its machine in guest RAM, and the ROMs read the files of the engine
    snapshotFormat: `state${STATE_VERSION}-ram${RAM_FORMAT}-bios${await digest(["seabios.bin", "vgabios.bin"].map((file) => `${engine}/${file}`))}`,
  }),
);

await build({
  entryPoints: [`${root}src/client/index.ts`, `${root}src/client/machine.ts`],
  outdir: client,
  bundle: true,
  format: "esm",
  target: "es2022",
  minify: true,
  logLevel: "warning",
});
for (const file of ["index.html", "machine.html", "styles.css", "shots"]) {
  await cp(`${root}src/client/${file}`, `${client}/${file}`, { recursive: true });
}
await cp(`${root}logo.svg`, `${client}/logo.svg`);
