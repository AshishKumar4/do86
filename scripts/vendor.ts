// Builds Stratum, the emulator, and copies what do86 uses of it to vendor/stratum.
// Usage: bun scripts/vendor.ts [path to the stratum repository, default ../stratum]

import { cp } from "node:fs/promises";
import { $ } from "bun";

const root = new URL("..", import.meta.url).pathname;
const stratum = Bun.argv[2] ?? `${root}../stratum`;

await $`make build/v86.wasm`.cwd(stratum);
await $`bun run build:esm`.cwd(stratum);

for (const file of ["build/libv86.mjs", "build/v86.wasm", "bios/seabios.bin", "bios/vgabios.bin"]) {
  await cp(`${stratum}/${file}`, `${root}vendor/stratum/${file.split("/")[1]}`);
}
