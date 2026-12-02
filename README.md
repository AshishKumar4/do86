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
module for the same code and finds it by hash. Missing modules are collected and ranked by how
much interpreted work they would have saved. An engine holds 4 MB of them: first what its own
machine missed, then what machines of that system need in general. When a machine has
interpreted enough code that a module exists for, its engine is loaded again with them. That
takes 2 s and keeps the screen. Machines that boot the same images share their modules.

**Nothing can read real time.** Inside a facet, time stands still while code runs, and the
clock of the Durable Object around it catches up with real time only every second or two. So
the clock of a machine runs by itself: guest time is the work of the CPU times a measured rate.
The Durable Object calls the engine once per turn (about 24 ms of guest time) and passes its
time with each call; where that has just caught up, the engine measures its rate and corrects
its clock, by running a little faster or slower.

**Storage is one table of 64 KiB blocks** with two rows per block. Writes never touch the row
of the last checkpoint, and a checkpoint is one small write that commits everything since the
previous one. After a crash, memory, devices and disks are all from the same moment.

**Checkpoints barely pause the machine.** Most changed memory is written while the machine
runs. It only stops for the remainder and the device state: 40 to 230 ms.

**A snapshot is a checkpoint in the bucket**: memory, device state and the disk blocks the guest
wrote, in 4 MB parts. The first part holds what a machine needs to start, so its screen is
there after a second or two. The rest is copied behind it, and the machine answers when the
copy is done. What the guest needs before its part has come is fetched at once, and the CPU
waits for it.

**The screen** is diffed in tiles against what the browsers have; only changed tiles are sent.

## Systems

The catalog is in [`src/shared/catalog.ts`](src/shared/catalog.ts). You can also boot your own
image from a URL.

This is what `scripts/e2e.ts --cold` saw on 2026-12-01: every system
booted from its images, without its snapshot, eight at a time. The numbers are from the second
to the fourth boot of each system. The first boot of an image that nobody has booted before runs
interpreted and takes longer (Linux 6.8: 29 s, FreeBSD: 310 s); it leaves its compiled code for
the ones after it. A graphical system counts as booted when its screen shows detail, not at the
first pixel.

| System | Cold boot |
|---|---|
| FreeDOS, MikeOS, ELKS | Prompt in 1 to 3 s |
| Linux 6.8 | Shell in 4 to 11 s |
| AqeousOS | Shell in 5 to 15 s |
| ToaruOS | Desktop in 9 to 13 s |
| Linux 4, Tilck | Shell and console in 12 to 17 s |
| KolibriOS | Desktop in 17 to 21 s |
| HelenOS | Desktop in 22 to 24 s |
| MINIX 3 | Login in 36 to 54 s |
| Redox | Login in 46 to 52 s |
| SerenityOS | Desktop in 42 to 83 s |
| ReactOS | Desktop in 50 to 81 s |
| 9front | Desktop in 50 to 77 s |
| OpenBSD | Login in 92 to 130 s |
| NetBSD | Login in 54 to 165 s |
| Tiny Core Linux 11 | Desktop in 128 to 163 s |
| Damn Small Linux | X in 99 to 298 s |
| FreeBSD | Login in 172 to 247 s |
| Haiku | Desktop in 202 to 255 s |
| SliTaz | Desktop in 402 to 411 s |
| antiX 26, Lubuntu 18.04, Slax 12 | Desktop after 30 to 45 minutes |

With a snapshot, a new machine does not boot: it continues where the published one was. Every
catalog system has one. The screen of a new machine is there one to two seconds after it was
created. It answers when it has copied its snapshot:

| System | Snapshot | Answers after |
|---|---|---|
| FreeDOS, MikeOS, ELKS, AqeousOS, KolibriOS, Tilck, NetBSD, 9front, Linux 6.8, Linux 4, Tiny Core Linux 11, Redox | 1 to 181 MB | 1 to 4 s |
| Damn Small Linux, OpenBSD, FreeBSD, ToaruOS, ReactOS | 51 to 121 MB | 2 s |
| SerenityOS, MINIX 3, HelenOS | 82 to 112 MB | 3 s |
| Haiku, Slax 12 | 444 to 491 MB | 6 s |
| SliTaz, antiX 26 | 507 MB | 9 s |
| Lubuntu 18.04 | 712 MB | 11 s |

These are the times with all 25 started at once. Keys typed before a machine answers are kept
for it.

The three Linux desktops are there for this reason. A cold boot of a current desktop Linux takes
half an hour or more. From a snapshot the desktop is there in seconds, with the compiled code of
the machines before it. It is still a slow PC: the desktop answers, a browser in it is a
test of patience.

A snapshot belongs to a format, not to a build: it survives every change of do86 or of the
emulator that leaves the saved state alone. The compiled code of a system is kept the same way.

On Linux the test also checks the serial shell, DHCP, HTTP, a TCP connection to another port, a
save and restore with the memory intact, and a reload of the engine with compiled code.

## Run your own

You need a Cloudflare account with Workers Paid, R2 and the Worker Loader, and [Bun](https://bun.sh).

```sh
bun install
bun scripts/images.ts        # puts the images of the catalog into the R2 bucket
bun run deploy               # builds and deploys the Worker of wrangler.jsonc
bun scripts/e2e.ts <host>    # boots every system on the deployment and checks what it does
```

To publish snapshots, give the Worker a secret and run the test with it. Every system that
boots is published as the snapshot of its kind:

```sh
bunx wrangler secret put ADMIN_TOKEN
DO86_ADMIN_TOKEN=<the same> bun scripts/e2e.ts <host> --only boot --publish
```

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
  or loaded again, or waits for a part of its snapshot.
- TCP connections from outside (`nc host port`, then the name of a machine) need a Spectrum
  application that points at the Worker. Without one, the code for it is there and nothing
  reaches it.
- Anyone who knows the address of a deployment can start machines, and a machine can open TCP
  connections to the internet. Put access control in front of it before you share it.
