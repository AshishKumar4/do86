# do86

x86 PCs that run inside Cloudflare Durable Objects. No containers and no VMs behind them: the
processor, the memory and the devices are emulated in WebAssembly, in the Durable Object itself.

Each machine is one Durable Object. You open it in a browser, and it continues where it stopped
when you come back.

Try it at [do86.dev](https://do86.dev).

The emulator is [Stratum](https://github.com/AshishKumar4/stratum), my fork of
[v86](https://github.com/copy/v86).

## What a machine has

- A 32-bit x86 CPU with up to 8 cores (emulated one at a time).
- Up to 3.5 GB of memory. 64 MB stays in the Durable Object; the rest is paged to its SQLite
  database, 4 KiB at a time.
- A floppy, a CD-ROM, an IDE disk and a SATA disk. Images are read on demand from R2, from any
  HTTPS server with range requests, or from the v86 image host. Writes go to the database; the
  image is never modified.
- VGA and SVGA graphics, PS/2 keyboard and mouse, a serial port.
- A network card. DHCP, DNS and ping are answered locally. HTTP goes out through `fetch`, other
  TCP through Worker sockets. No outbound UDP.
- Checkpoints. Memory, devices and disks are saved together every 5 to 60 s. If Cloudflare
  evicts the machine, it resumes from the last checkpoint.
- Snapshots. A booted system can be published. New machines of that system start from the
  snapshot in seconds instead of booting for minutes.

## How it works

```
browser ── WebSocket ──▶ Worker ──▶ Durable Object (one per machine)
                                      │  decides when the machine runs, saves and reloads
                                      ▼
                                    engine (a facet, loaded through the Worker Loader)
                                      emulator + SQLite: memory, disks, checkpoints
```

**The engine is loaded code.** Workers cannot compile WebAssembly at run time, but the
emulator's JIT produces WebAssembly. So the Durable Object loads the emulator as a
[facet](https://developers.cloudflare.com/dynamic-workers/usage/durable-object-facets/) through
the Worker Loader, together with JIT modules from earlier runs. The JIT generates the same
module for the same code and finds it by hash. Missing modules are collected, ranked by how
much interpreted work they would have saved, and the best 4 MB are loaded the next time the
engine restarts. A restart takes 2 to 4 s and keeps the screen. Machines that boot the same
images share their modules.

**The engine has no clock.** Inside a facet, time stands still while code runs. The Durable
Object calls the engine once per turn (about 24 ms of guest time) and passes the real time with
each call. Within a turn the CPU runs, and sleeps where the guest idles; guest time follows the
instructions executed.

**Storage is one table of 64 KiB blocks** with two rows per block. Writes never touch the row
of the last checkpoint, and a checkpoint is one small write that commits everything since the
previous one. After a crash, memory, devices and disks are all from the same moment.

**Checkpoints barely pause the machine.** Most changed memory is written while the machine
runs. It only stops for the remainder and the device state.

**A snapshot is a checkpoint in the bucket**: memory, device state and the disk blocks the guest
wrote, in 4 MB parts. A new machine copies the parts into its database as its first checkpoint.

**The screen** is diffed in tiles against what the browsers have; only changed tiles are sent.

## Systems

The catalog is in [`src/shared/catalog.ts`](src/shared/catalog.ts). You can also boot your own
image from a URL. This is what `scripts/e2e.ts` saw on my staging deployment on 2026-12-01, with
seven minutes per system, eight at a time, booting from the images without snapshots. A
graphical system counts as booted when its screen shows detail, not at the first pixel.

| System | Result |
|---|---|
| FreeDOS, MikeOS, ELKS | Prompt in 1 to 2 s |
| AqeousOS | Shell in 3 s |
| Linux 6.8, Linux 4 | Shell in 4 s and 15 s |
| KolibriOS, Tilck | Desktop and console in 14 s |
| HelenOS | Desktop in 22 s |
| MINIX 3 | Login in 38 s |
| Redox | Login in 41 s |
| 9front | Desktop in 68 s |
| ReactOS | Desktop in 71 s |
| OpenBSD | Login in 106 s |
| NetBSD | Login in 133 s |
| SerenityOS | Desktop in 161 s |
| Tiny Core Linux 11 | Desktop in 172 s |
| Damn Small Linux | X in 290 s |
| Haiku | Desktop in 350 s |
| FreeBSD | Login in 246 s in a later run, not within seven minutes in this one |
| ToaruOS | Stuck at its boot menu in this run |
| antiX 26, Lubuntu 18.04, Slax 12 | Desktop after about 30 minutes |
| SliTaz | Still booting after seven minutes |

With a snapshot, a new machine does not boot: it continues where the published one was. These
are the times from the creation of a machine until it was there, in the same run:

| System | From its snapshot |
|---|---|
| FreeDOS, MikeOS, ELKS | 1.4 to 2 s |
| KolibriOS, Tilck, NetBSD | 3 to 4 s |
| 9front, Linux 4, Linux 6.8 | 4 to 5 s |
| Tiny Core Linux 11, OpenBSD, Damn Small Linux, FreeBSD, HelenOS | 7 to 8 s |
| MINIX 3 | 10 s |
| SerenityOS, ReactOS, Redox | 14 to 15 s |
| Haiku | 56 s (505 MB to copy) |
| antiX 26 | 25 to 33 s |
| Slax 12 | 27 to 63 s |
| Lubuntu 18.04 | 39 to 85 s |

The three Linux desktops are there for this reason. A cold boot of a current desktop Linux runs
almost only code that the JIT has not compiled before, at 30 to 70 million instructions per
second, and takes half an hour. From a snapshot the desktop is there within a minute or so, with the
compiled code of the boot before it. It is still a slow PC: the desktop answers, a browser in it
is a test of patience.

On Linux the test also checks the serial shell, DHCP, HTTP, a TCP connection to another port, a
save and restore with the memory intact, and a reload of the engine with compiled code: a shell
loop that took 10 to 19 s ran in 3.5 s afterwards.

## Run your own

You need a Cloudflare account with Workers Paid, R2 and the Worker Loader, and [Bun](https://bun.sh).

```sh
bun install
bun scripts/images.ts        # puts the images of the catalog into the R2 bucket
bun run deploy:staging       # builds and deploys the default environment of wrangler.jsonc
bun scripts/e2e.ts <host>    # boots every system on the deployment and checks what it does
```

To publish snapshots, give the Worker a secret and run the test with it. Every system that
boots is published as the snapshot of its kind:

```sh
bunx wrangler secret put ADMIN_TOKEN
DO86_ADMIN_TOKEN=<the same> bun scripts/e2e.ts <host> --only boot --publish
```

Snapshots belong to one build of the emulator. After a change to Stratum, publish them again.

`wrangler.jsonc` names my domain and bucket. Change them to yours.

To change the emulator, clone Stratum next to this repository and run `bun scripts/vendor.ts`.
It builds Stratum and copies the result to `vendor/stratum`.

## Layout

| Path | What |
|---|---|
| `src/worker` | The Worker: pages, the API of machines, the Durable Object that owns a machine, TCP connections |
| `src/engine` | The engine of a machine: emulator, clock, storage, disks, screen, network |
| `src/shared` | The catalog and the WebSocket protocol, used by the Worker, the engine and the browser |
| `src/client` | The pages |
| `scripts` | Build, image upload, end-to-end test |
| `vendor/stratum` | The emulator, built from Stratum |

## Limits

- The emulator is a 32-bit PC. Systems that need a 64-bit processor do not run.
- The guest is slower than in a browser: a Durable Object has one thread, and the JIT only runs
  code that an earlier run has generated.
- Cloudflare moves an engine that computes hard to another process, once, seconds after it
  starts to. The machine goes back to its last save, a few seconds old, and continues after a
  second or two. The screen stays as it is meanwhile.
- An engine has about 200 MB of memory for everything. 64 MB of guest memory and 4 MB of
  compiled code is what fits beside a 1280x800 screen; larger values ended as "exceeded memory".
- The clock of a guest can be a few percent off, and it stands still while the machine is saved
  or loaded again.
- TCP connections from outside (`nc host port`, then the name of a machine) need a Spectrum
  application that points at the Worker. Without one, the code for it is there and nothing
  reaches it.
- Anyone who knows the address of a deployment can start machines, and a machine can open TCP
  connections to the internet. Put access control in front of it before you share it.
