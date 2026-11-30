# DO86: x86 PCs in Cloudflare Durable Objects

Full x86 PCs emulated by **Stratum** (our v86 fork), one Durable Object per machine. A browser
connects over a WebSocket, gets the screen as tile updates and sends keyboard and mouse input.

- **Staging**: https://do86-staging.ashishkumarsingh.com (worker `do86-staging`, the default wrangler environment)
- **Production**: https://do86.ashishkumarsingh.com (worker `do86`, `--env production`)
- **do86 repo**: GitHub `AshishKumar4/do86`
- **stratum repo**: GitHub `AshishKumar4/stratum`, cloned next to do86 (`../stratum`)

## Architecture

```
browser ←WebSocket→ Worker → MachineDO (supervisor, one per machine) → Engine (facet, loaded code)
```

- **`MachineDO`** (`src/worker/machine.ts`) owns a machine. It loads the engine as a facet through
  the Worker Loader, tells it the time, saves it on an alarm, puts it to sleep when nobody is
  connected, and reloads it with new JIT modules.
- **`Engine`** (`src/engine/index.ts`) runs in the facet: the emulator, its clock, its storage
  (the facet's own SQLite), the screen, the network. Browsers attach to it directly: the
  WebSocket is accepted inside the facet.
- **Storage** (`src/engine/store.ts`): one table of 64 KiB blocks, two rows per block. Kinds: guest
  RAM, video memory, device state, one per drive. A checkpoint commits an epoch; rows of a later
  epoch are deleted at the next start.
- **Guest RAM** (Stratum `src/rust/cpu/ram.rs`): 64 KiB extents, a pool of 64 MiB in wasm memory,
  the rest paged through the block store. One conversion from guest physical to host addresses.
- **JIT**: a module covers one page and its bytes depend only on the code. The engine finds
  modules of earlier runs by SHA-256 (`src/engine/jit.ts`); the supervisor keeps them per kind of
  machine in R2 (`src/worker/jit-pack.ts`) and reloads the engine with them (`generation`).
- **Protocol** (`src/shared/protocol.ts`) and **catalog** (`src/shared/catalog.ts`) are shared by
  the Worker, the engine and the browser. The catalog is the only list of systems.

## Platform facts (measured on staging, 2026-11-30)

Do not assume platform behaviour. These were measured; measure again before you rely on more.

- **A facet has no clock.** `Date.now()` and `performance.now()` stand still while it computes.
  A timer advances them by its own delay, an I/O wait by the wait. A facet that chains 0 ms or
  1 ms timers starves its own interval timers and every timer and continuation of the
  supervisor. The supervisor's `Date.now()` is true right after an awaited call into the facet.
  So: the supervisor loops `await engine.tick(Date.now())`, the engine answers when it wants the
  time again, and the machine pauses 1 ms every few busy turns (`src/engine/clock.ts`,
  `src/engine/vm.ts`).
- **Instructions are not time.** A turn of the guest is a number of instructions. Repeated string
  instructions and device accesses in JavaScript count as several (Stratum `count_work`).
- **Turns must stay short.** Turns that run for seconds starve the alarm; it then ends as
  `exceededWallTime` and the object resets.
- **Storage writes need syncs.** About 10 MB of SQLite writes without `storage.sync()` reset the
  object. Every writer syncs after 1 MiB (`SYNC_BYTES`).
- **A facet holds about 224 MB** of wasm or JS buffers in an empty probe, and dies before 256 MB.
  A machine with a 128 MiB pool and a 1920x1080 screen ended as `exceededMemory`, again after every
  restore, and so did Haiku with 96 MiB. The pool is 64 MiB.
- **Another facet is not a faster place for RAM than SQLite.** An engine reaches a sibling facet
  only through the object that owns both: 7 ms per 64 KiB extent, 1.5 ms when many are asked for at
  once. A SQLite read of an extent in the engine takes 0.05 to 0.3 ms and is synchronous; a write
  with a sync per MiB takes 2.9 ms.
- **Experimental compatibility flags are rejected on deploy** (error 10021). `precise_timers`, which
  would give an engine a clock, is one of them. `udp_ingress` is not.
- **Inbound TCP** reaches the `connect()` handler only through a Spectrum application with a Worker
  origin (Pro or Business zone, one per zone, one port). There is none yet.
- **Runtime WebAssembly compilation is blocked.** Modules compile only when the Worker Loader
  loads them (`{ wasm: ArrayBuffer }`).
- **Bindings for the facet**: `ctx.exports.X({ props })`, not `ctx.exports.X`.
- **Engine logs** reach the Worker log only through the `tails` entrypoint (`EngineLog`), and
  only when an invocation of the engine ends. `wrangler tail` drops events under load, so failed
  invocations are also kept with the machine: `GET /api/machines/<id>` lists them as `failures`.
- **An alarm that throws** is retried with backoff and then not at all. A machine without alarms is
  not saved and never sleeps.
- **No `ImageData`** in Workers. An exception in a timer callback is silent: the machine reports
  failures as its status.
- **Deploys reset running objects**, and for minutes after one, new objects are reset too
  (invocations end as `canceled`). Wait four minutes after a deploy and use new machine ids.
- **A disk that the host stores** (`Disk`) has to return an array from `get_state`: the emulator's
  serializer reads its length.

## Known issues (2026-11-30)

- 16 of 22 catalog systems boot within seven minutes (table in README.md).
- **Resets in the first minute.** About 4 of 22 new machines lose their engine once: `tick` and
  `fetch` end as `canceled`, the machine boots again. The `tick` that is canceled has used 100 to
  450 ms of cpu, where 30 ms is the plan. Cause not found; long turns that starve the owning
  object are the suspect.
- **AqeousOS** (2 cpus, SATA, 3.5 GB) reached its shell once and showed nothing in other runs.
- **ReactOS**: "Can't load boot driver Intelide.sys". **DSL**: black 1024x768 screen. **ToaruOS**:
  sometimes does not take the key at its boot menu. **Haiku, SliTaz**: too slow.
- **Tiny Core 15** panics ("Attempted to kill the idle task"); the catalog has version 11.
- `exceededCpu` ended engines of Haiku, ReactOS and FreeBSD in runs where their alarms were
  broken, and Haiku once later. A cpu-bound Linux ran 177 s without it. Not understood. Browsers
  send an `alive` message every 5 s, since an incoming message renews the budget.

## Build, deploy, test

```sh
bun install
bun run typecheck
bun run deploy:staging                      # build + wrangler deploy (staging)
bun scripts/e2e.ts do86-staging.ashishkumarsingh.com [--os a,b] [--seconds N] [--only boot]
bun scripts/images.ts                       # catalog images → R2 bucket do86-assets, images/
```

Stratum (when the emulator changes):

```sh
cd ../stratum && export PATH=$HOME/.cargo/bin:$PATH
make build/v86.wasm && bun run build:esm
cd ../do86 && bun scripts/vendor.ts
```

## Rules

1. **Never edit `vendor/stratum/libv86.mjs` or `v86.wasm`.** Change Stratum, rebuild, vendor.
2. **No local runtime.** Test on staging. `scripts/e2e.ts` is the test; it writes the last screen
   of every machine to `.scratch/e2e`. Look at the screens.
3. **Test with new machine ids.** An old machine continues from its checkpoint.
4. **Test KolibriOS, Linux and AqeousOS after any change.** They use different paths: floppy and
   graphics; kernel, serial and network; multiboot, SATA, several cpus and paged memory. AqeousOS
   does not boot yet.
5. **Production**: `--env production` deletes the Durable Object class of the first version with
   all its data (migration `v2`). Deploy it only when asked.
6. Scratch files go to `.scratch` (ignored). `/tmp` is RAM on this machine.
