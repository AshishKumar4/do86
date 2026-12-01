# do86

x86 PCs that run inside Cloudflare Durable Objects. No containers and no VMs behind them: the
processor, the memory and the devices are emulated in WebAssembly, in the Durable Object itself.

Each machine is one Durable Object. You open it in a browser, and it continues where it stopped
when you come back.

Try it at [do86.dev](https://do86.dev).

The emulator is [Stratum](https://github.com/AshishKumar4/stratum), my fork of
[v86](https://github.com/copy/v86).

## What a machine has

- A 32-bit x86 processor with up to 8 cores, executed one at a time.
- Up to 3.5 GB of memory. 64 MB of it are in the Durable Object at a time. The rest is paged from
  and to its SQLite database in pieces of 64 KiB.
- A floppy, a CD-ROM, an IDE disk and a SATA disk. An image is read from where it is as the guest
  reads it: an R2 bucket, any HTTPS server with range requests, or the split images of the v86
  image host. What the guest writes stays in the database. The image is never changed.
- VGA and SVGA graphics, a PS/2 keyboard and mouse, a serial port.
- A network card. DHCP, DNS and ping are answered by the machine's own network. HTTP goes out
  through `fetch`, every other TCP connection through a socket of the Worker. There is no UDP
  to the outside.
- Checkpoints. Memory, devices and disks are saved together about once a minute, and when
  nobody is connected. A machine that Cloudflare evicts continues from its last checkpoint.
- Snapshots. A system that has booted once can be published. A new machine of that system
  continues from there, a few seconds after you start it, where booting takes minutes.

## How it works

```
browser ── WebSocket ──▶ Worker ──▶ Durable Object (one per machine)
                                      │  decides when the machine runs, saves and reloads
                                      ▼
                                    engine (a facet, loaded through the Worker Loader)
                                      emulator + SQLite: memory, disks, checkpoints
```

**The engine is loaded code.** A Worker cannot compile WebAssembly while it runs, and the JIT of
the emulator produces WebAssembly. So the Durable Object loads the emulator as a
[facet](https://developers.cloudflare.com/dynamic-workers/usage/durable-object-facets/) through
the Worker Loader, together with the modules that the JIT generated in earlier runs. The JIT
generates the same module for the same code again and finds it by its hash. Modules that it
does not find are collected, and the engine is loaded again with them: the machine is saved,
its Durable Object starts again with the new modules, and the machine continues. That takes a
second or two, waits for a moment in which you do not type, and leaves the screen as it is.
Machines that boot the same images share their modules.

**The engine has no clock.** In a facet the time stands still while code runs. The Durable
Object that owns the machine waits while the engine computes, so it knows the time. It calls the
engine once for every turn of the guest, about 8 ms of execution, and tells it the time with
each call. Within a turn the clock of the guest follows the instructions that it executes, at
the speed that the calls show. A machine that is not called stands still.

**Storage is one table of 64 KiB blocks** with two rows per block. A write never touches the row
of the last checkpoint, and a checkpoint is one small write that makes all blocks since the
last one count. After a crash the machine has its memory, its devices and its disks from the
same moment.

**A checkpoint does not stop the machine for long.** Most of the memory that changed is written
while the machine runs. Then it stands still for the rest and for the devices.

**A snapshot is a checkpoint in the bucket.** It holds the memory, the device state and the disk
blocks that the guest wrote, in parts of 4 MB under a revision of its own. A new machine copies
the parts into its database and commits them as its first checkpoint.

**The screen** is compared with what the browsers have, in tiles, and only the tiles that
changed are sent.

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
