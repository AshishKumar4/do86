# do86

x86 PCs that run inside Cloudflare Durable Objects. No containers and no VMs behind them: the
processor, the memory and the devices are emulated in WebAssembly, in the Durable Object itself.

Each machine is one Durable Object. You open it in a browser, and it continues where it stopped
when you come back.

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
the facet is replaced, and the machine continues. Machines that boot the same images share
their modules.

**The engine has no clock.** In a facet the time stands still while code runs. The Durable
Object that owns the machine waits while the engine computes, so it knows the time, and it tells
the engine in a loop of calls. Between two of them the clock of the guest follows the number of
instructions that it executed.

**Storage is one table of 64 KiB blocks** with two rows per block. A write never touches the row
of the last checkpoint, and a checkpoint is one small write that makes all blocks since the
last one count. After a crash the machine has its memory, its devices and its disks from the
same moment.

**The screen** is compared with what the browsers have, in tiles, and only the tiles that
changed are sent.

## Systems

The catalog is in [`src/shared/catalog.ts`](src/shared/catalog.ts): KolibriOS, Linux, FreeDOS,
AqeousOS, ReactOS, Haiku, SerenityOS, Damn Small Linux, Tiny Core, SliTaz, OpenBSD, NetBSD,
FreeBSD, 9front, MINIX, HelenOS, Redox, ToaruOS, Tilck, MikeOS and ELKS. You can also boot your
own image from a URL.

## Run your own

You need a Cloudflare account with Workers Paid, R2 and the Worker Loader, and [Bun](https://bun.sh).

```sh
bun install
bun scripts/images.ts        # puts the images of the catalog into the R2 bucket
bun run deploy:staging       # builds and deploys the default environment of wrangler.jsonc
bun scripts/e2e.ts <host>    # boots every system on the deployment and checks what it does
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

- The guest is slower than in a browser: a Durable Object has one thread, and the JIT only runs
  code that an earlier run has generated.
- The clock of a guest runs a few percent slow.
- TCP connections from outside (`nc host port`, then the name of a machine) need a Spectrum
  application that points at the Worker. Without one, the code for it is there and nothing
  reaches it.
- Anyone who knows the address of a deployment can start machines, and a machine can open TCP
  connections to the internet. Put access control in front of it before you share it.
