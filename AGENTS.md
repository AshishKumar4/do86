# DO86: x86 PCs in Cloudflare Durable Objects

Full x86 PCs emulated by **Stratum** (our v86 fork), one Durable Object per machine. A browser
connects over a WebSocket, gets the screen as tile updates and sends keyboard and mouse input.

- **The one deployment**: https://do86.dev (worker `do86`, `wrangler.jsonc`). A staging worker
  and the address do86.ashishkumarsingh.com existed until 2026-12-02: the notes below that say
  "measured on staging" are from it.
- The bucket `do86-assets` holds the images, the JIT packs and the snapshots.
- **do86 repo**: GitHub `AshishKumar4/do86`
- **stratum repo**: GitHub `AshishKumar4/stratum`, cloned next to do86 (`../stratum`)

## Architecture

```
browser ←WebSocket→ Worker → MachineDO (supervisor, one per machine) → Engine (facet, loaded code)
```

- **`MachineDO`** (`src/worker/machine.ts`) owns a machine. It loads the engine as a facet
  through the Worker Loader. A machine runs in slices: one invocation of the object's `alarm`
  starts the machine if a browser asked, or puts it to sleep when nobody is connected (`awake`).
  Then it runs the machine for up to 15 s (`run`) and looks after it meanwhile (`tend`: save it,
  load new JIT modules), and sets the alarm for now. Each call `engine.tick` of `run` is one
  turn of the guest, about 24 ms of its time (`Machine.takeTurn`): the cpu runs, and where the
  guest has nothing to do it sleeps in the engine until a timer or a device wakes it, as often
  as that fits. A machine that is not called stands still, and between two calls the engine is
  free for browsers, the network and other calls.
  A machine keeps the version of the JIT pack that its engine was loaded with (`Stored.pack`),
  also when the platform resets the object: other modules are other code, and that is a new
  isolate. To load new JIT modules the object saves the machine, drops the engine
  (`ctx.facets.abort`) and loads it again; the browser reconnects after about two seconds. The
  object itself stays: after `ctx.abort` it was away for 7 s more with 500 MB of storage and 10 s
  with 750 MB. It waits for 2 s without input before it does. A machine that slept wakes with the newest modules, and an object that
  the platform reset loads them too if the machine has generated enough since
  (`Stored.newUnits`): the engine is loaded anew then in any case.
- **`Engine`** (`src/engine/index.ts`) runs in the facet: the emulator, its clock, its storage
  (the facet's own SQLite), the screen, the network. Browsers attach to it directly: the
  WebSocket is accepted inside the facet.
- **Storage** (`src/engine/store.ts`): one table of 64 KiB blocks, two rows per block. Kinds: guest
  RAM, video memory, device state, one per drive. A checkpoint commits an epoch; rows of a later
  epoch are deleted at the next start.
- **Guest RAM** (Stratum `src/rust/cpu/ram.rs`): a pool of 4 KiB frames in wasm memory, 64 MiB,
  and the other pages paged through the block store. One conversion from guest physical to host
  addresses. A row of the store holds the pages of 64 KiB of guest memory that have content
  (`src/engine/ram-pages.ts`), so a checkpoint writes a row per group, not per page, and only
  the bytes of pages that changed. `Checkpoint.format` says how RAM lies in the store; a
  checkpoint of another form is dropped and the machine boots from its disks.
- **JIT**: a module covers one page and its bytes depend only on the code. The engine finds
  modules of earlier runs by SHA-256 (`src/engine/jit.ts`); the supervisor keeps them per kind of
  machine in R2 (`src/worker/jit-pack.ts`) and reloads the engine with them (`generation`) when
  other modules would have saved it about 4 s of interpreting, on balance (`Choice.gain`,
  `MachineDO.gains`): what it interpreted for lack of modules that the next engine would have,
  less what it ran in modules that the next would not have. It asks each time that it has
  interpreted as much of code that it had generated a module for and could not run
  (`RELOAD_AFTER_UNAVAILABLE`, Stratum `get_unavailable_work`). Until 2026-12-03 any other
  choice of modules loaded the engine anew, and a busy guest with more code than an engine
  holds was loaded anew every minute or two without end. A pack has
  versions that do not change, one per update, and a pointer to the newest. The bucket keeps a
  version for a day after another became the newest. A pack keeps 24 MiB (`MAX_PACK_BYTES`) and
  ranks its modules for that by `work`: the instructions that guests executed in the code of
  the module, in the module itself (Stratum counts them, `JitModules.ran`) or interpreted for
  lack of it (counted in the page before the module is generated). Work halves
  in three days (`WORK_HALF_LIFE_MS`). A second ranking, `boot`, does not fade and is all that
  a report of a booting machine adds to: a boot runs the same code every time and runs it
  once. An engine loads 4 MiB (`LOADED_BYTES`), chosen for its machine (`loadedUnits`): for
  a machine that boots, by `boot`; else what the guest of the machine itself executed of
  late, compiled or not (`Needs`, kept in the object as `jit-demand` and, for each generation
  of the engine, `jit-needs`; what an earlier engine saw counts half), then what is worth
  most in general, and of
  the modules of one page only one. An engine runs nearly all of what is chosen for it, so
  the size is what its memory bears (see Platform facts), and one that still ends as
  `exceededMemory` twice goes on without modules (`MachineDO.outOfMemory`). Until 2026-12-02 work
  halved with every report that had not needed a module, and every machine got the same
  8 MiB: a pack held what the last two or three machines had done. When Lubuntu opened a
  terminal, what its engine had loaded covered 9 % of the work that it interpreted; the best
  8 MiB for it cover 89 %, and with those the terminal was there after 16 to 18 s, not after
  27 to 54 (three machines each). A module holds the hot
  entry points of its page, not every one that was seen (Stratum `HOT_ENTRY_SHARE`): it is
  about 40 % smaller, twice as many fit an engine, and a page of which the engine has a module
  is generated from exactly that module's entry points, so the module is found whatever this
  run has seen (267 of 272 loaded modules against a store from another session; 216 of 274
  before). A module also leaves out the blocks that had never run when it was generated
  (Stratum `Blocks`, `Seen`): 35 to 45 % of the instructions of a module were in such blocks.
  A jump into a block that is not there leaves the module, and the page is generated again
  with that block when it happens often. Modules are 36 % smaller. The pack keeps where the
  blocks of a module begin (`blocks`) next to its entry points, and a page of which the engine
  has a module is generated from both. On do86.dev the first terminal of a Lubuntu machine
  interpreted 126 to 133 M of its 860 to 896 M instructions, not 199 to 208 M, and was there
  after 13.9 s (median of 18 launches), not after 16.3 s. A pack is keyed by
  the media of the machine, not by the build of the emulator: a module is used only where the
  JIT generates the same bytes again. Stratum keeps that true from build to build: everything
  that generated code refers to has a fixed address (`global_pointers.rs`). Until 2026-12-01
  the TLB was a static, its address was in every module, and each build of Stratum made every
  stored module useless, with no sign of it except cold boots that ran interpreted (0 hits
  with 4 MiB of modules loaded). When a build does generate other code, a new module begins
  with the `work` and `boot` of the stored ones from the same page and entry points, and a
  module that four reports in a row passed over for one from the same source is left out of
  what a booting machine loads until a machine runs or misses it again (`source` in
  `jit-pack.ts`). A page that is mapped twice can have two modules from one
  source, so nothing is devalued for it. A pack keeps passed-over modules after the others; one
  that it dropped and that is missed again begins with the worth of its siblings.
- **Snapshots** (`src/engine/snapshot.ts`): the checkpoint of a booted machine in R2. A new machine
  of the same catalog system (`Stored.os`) with no checkpoint of its own continues from it.
  Such a machine is the machine that the snapshot was published as (`publishedSpec`), whatever
  the catalog says since: the engine continues from a snapshot only where the description of
  the machine is the same text. So a change of a catalog entry reaches cold boots at once, and
  new machines when the snapshot is published again (on 2026-12-03 a changed entry made every
  new Lubuntu, Slax and antiX boot from its image for ten minutes).
  Each publication is a revision of its own; the manifest names the current one.
  `POST /api/machines/<id>/publish` with the admin token publishes; `e2e.ts --publish` does it for
  every system that boots, once the guest is quiet.
  - The parts come in an order: device state, video memory and the first megabyte of guest RAM
    (`startParts`, one or two parts), then the RAM that was in the pool when the snapshot was
    taken, then the rest. The object after the last part is the index: which blocks each part
    holds.
  - A machine starts when the first parts are in its store: its screen is there after a second
    or two. `SnapshotCopy` brings the rest, eight parts ahead, and until it has, the status
    stays "restoring" and the machine answers little or not at all: the platform holds what an
    object sends until its writes are stored, and the copy writes all the time (see Platform
    facts). The first checkpoint waits for the copy, frames from the network are kept, and the
    clock runs on its own count (`Clock.alone`).
  - What the guest needs before its part has come is asked for at once. The cpu waits for a page
    inside a run, with the WebAssembly stack suspended (`ram_await` in Stratum,
    `RamPages.wait`). A write that makes a device copy guest memory waits for that memory
    first (`IO.register_write_copying` in Stratum: the regions of an IDE transfer, of AHCI
    commands, of a floppy transfer; virtio waits for the whole copy), because the device could
    not wait in the middle of its work. A disk waits for the blocks that it reads or writes
    (`Disk`). Interrupts that devices raise meanwhile are delivered by the main loop, not
    inside the call of the device.
  - The copy checks the index against the manifest and every part against the index. A
    snapshot whose index or first parts cannot be read or are damaged is not used: the machine
    boots (`SnapshotCopy.prepared`). One that fails later fails the machine, which boots when
    it is started again (`REJECTED_SNAPSHOT`). A manifest without `startParts` is of a snapshot
    that had to be copied whole and is not used.
  - A block is pending until its part is written, whatever the store has: a disk keeps blocks
    of the image next to the ones that it reads, and the guest wrote the one that the snapshot
    brings. A save waits for the run of the cpu that is in progress (`Machine.executing`): a
    run can wait in the middle of an instruction.
- **What survives a deploy** (`dist/engine/manifest.json`): `id` changes with any engine change
  and is in the Worker Loader key. `snapshotFormat` is Stratum's `STATE_VERSION`, the form of
  guest RAM in the store and a digest of the BIOS files; snapshots are keyed by it. JIT packs are keyed by the media of the
  machine. So snapshots and compiled code outlive every deploy and every build of Stratum
  that does not change the saved state or the generated code.
- **Checkpoints** write most changed memory while the machine runs and stop it only for the rest
  (`Machine.save`). Blocks count only when their epoch is committed, so the early writes are safe.
- **Keys** reach the guest one at a time (`Machine.pressKey`): a release no sooner than 30 ms of
  guest time after its press. A page that types text and the test send both together, and a
  guest that polls the keyboard and keeps the last byte saw only the release. The boot menu of
  ToaruOS never took Enter that way.
- **Protocol** (`src/shared/protocol.ts`) and **catalog** (`src/shared/catalog.ts`) are shared by
  the Worker, the engine and the browser. The catalog is the only list of systems. An entry
  can change bytes of its image as machines read it (`Edit`, applied in `Media.read`): the
  image in the bucket stays what its publisher made.

## Platform facts (measured on staging, 2026-11-30)

Do not assume platform behaviour. These were measured; measure again before you rely on more.

- **Nothing here can read real time.** In a facet, `Date.now()` and `performance.now()` stand
  still while it computes. A timer advances them by its own delay, an I/O wait by the wait: with
  one `setTimeout(1)` per five turns, `performance.now()` moved exactly 1 ms per timer, whatever
  the turns took. The supervisor's clock is hardly better in the loop that runs a machine
  (`MachineDO.run`). Traced on staging, 2026-12-01: the time that it tells the engine creeps by
  0 to 2 ms per turn, while a turn takes 25 to 40 ms, and catches up with real time in one step
  of 0.2 to 1.9 s about every 1.7 s. Over a few seconds the sum is right. The told time is
  never ahead of real time.
  - These do not make it catch up, awaited in the loop: `scheduler.wait(0)`, `wait(1)`,
    `wait(2)`, `setTimeout`, `caches.default.match`, a call to a stateless entrypoint
    (`ctx.exports`), asked by the supervisor or by the engine. Nor these beside the loop, not
    awaited: a `fetch`, a call to another Durable Object, a storage write, a cache lookup. Nor
    WebSocket traffic: a frame from the engine with every turn, a message from the client every
    25 ms, or a tenth of the usual traffic changed nothing.
  - These do, awaited in the loop: a call to another Durable Object, and
    `ctx.storage.kv.put` with `ctx.storage.sync()`. Each costs about 20 ms, as much as a turn.
    An awaited `fetch` does in part. A `fetch` or a call to another Durable Object that begins
    before the turn and is awaited after it does not, whether every turn or every eighth.
  - While the guest idles and the engine sleeps on its timers, the told time moves with every
    call, by the 25 ms that a turn takes. It stands still only while the engine computes.
  - In a plain request without a running guest, `scheduler.wait(0)` does refresh the clock. Why
    it does not in the loop is not known; workerd's `IoContext::now` clamps to pending timers,
    and the production timer is not public.
  So the clock of a machine runs by itself (`src/engine/clock.ts`): guest time is work times a
  rate, the rate is measured between two calls at which the told time had just caught up, and
  the clock makes up for what it is off by running up to twice or half as fast. It is not held
  to the told time: with a clock that stood still and jumped, GRUB measured the cpu's counter
  wrong and the 10 s of its menu took 40 to 250 s (HelenOS booted in 110 to 280 s, not 23).
  The cpu says how much of its work it interpreted, and the clock counts an interpreted
  instruction as eight compiled ones, so a change between the two kinds of code is followed
  with the next run. The rate is measured only over spans in which the guest computed for
  three quarters of the time: the rest of a span with sleeps is not the guest's speed. The real
  test is a cold boot of HelenOS: its GRUB menu counts down ten seconds in eight to ten, in
  steps of 0.3 to 1.7 s, and the desktop is there after 18 to 24 s.
- **A turn is almost all compute.** The tail events of an engine give the cpu time and the wall
  time of each call (`TraceItem.cpuTime`, `wallTime`): 400 turns of a busy guest took 7752 ms of
  cpu in 8038 ms, and 8.03 s passed between the first and the last (2026-12-02). An earlier
  figure of 2.5 to 4.5 ms per call was measured with the owner's clock and was wrong. A turn is
  24 ms of the guest's time, with its runs and sleeps inside one call: when every run and every
  sleep was a call, a guest with a timer of 1000 Hz lost most of its ticks.
- **Calls between an object and its facet starve everything else.** A loop
  `await engine.tick()` whose calls each compute for milliseconds is answered and called again
  without the platform looking at anything else: no screen, no stats, no answer to `report()`
  for as long as the guest executed. One `await scheduler.wait(0)` per call lets the rest
  through (`MachineDO.run`).
- **A guest uses few of the pages that lie next to each other.** With a pool of 64 KiB units, a
  Lubuntu desktop that did nothing loaded 1000 units and evicted 1000 every second, executed 5
  to 8 million instructions per second, and had used 2.1 of the 16 pages of a unit when it left
  the pool. Every unit that left took the compiled code of its pages with it: 700 to 1200 code
  pages per second. The pool holds single pages since (measured 2026-12-01).
- **A guest does not see a stall.** The clock of the machine followed real time also across the
  seconds in which the machine stood still (a save, a publication, a slice that waited for
  `tend`). Lubuntu's kernel reported "soft lockup - CPU#0 stuck for 23s" three times in its first
  90 s and gave up on its boot medium. Now `run` goes on while `tend` works, a machine that
  stands still is told no time and goes on from where its clock was (`Clock.resume`), and the
  clock leaves out a gap of more than 5 s between two calls (`STALL_MS`). A long turn is no
  stall: clipping at half a second made ReactOS lose a third of its time while it paged in. The
  clock of a guest is behind real time by the stalls it had.
- **Turns that page count for the speed of the guest.** The clock left out every turn after
  which the store was synced. A guest that pages syncs after almost every turn, so the speed was
  taken from the few turns that did not page: Slax showed 500 million instructions per second
  and executed 29 million, with turns of 70 ms. Only the wait for the storage is left out now
  (`Clock.waited`).
- **A module is 30 to 50 KB, and a boot makes thousands.** A cold boot of FreeBSD generated
  1900 modules in five minutes; the 4 MiB that an engine loads are 84 of them. Loaded by "what
  was generated last", 70 to 98 modules got 0, 11 and 79 hits in three generations: code of a
  boot runs once. Hence the ranking by interpreted work (see JIT above), which favours the code
  that runs all the time over the code of the moment.
- **Compiled code is ten to twenty times as fast as interpreted.** An OpenBSD boot under Node: 77
  million instructions per second interpreted, 825 with the JIT. Cloudflare's cpu does about 0.6
  of what the development machine does (a loop of dependent multiplications: 0.51 to 0.56 s
  against 0.37 s), and V8 does optimise WebAssembly there (the first call of a benchmark took
  1.85 s, the next ones 0.76 s). A Linux boot without any compiled code ran at 55 million
  instructions per second of cpu time on Cloudflare and at 91 under Node; with the readers of
  instruction bytes inlined (Stratum bd1af7f8), Node does 106. What a machine can do depends on how much of its time it
  spends in compiled code. A cold FreeBSD boot with work-ranked packs: 93 %, 90 %, 41 %, 92 %
  and 4 % interpreted in its five engine generations, login after six minutes.
- **R2 holds what machines share**: images, snapshots and JIT packs. What one machine needs is in
  its own SQLite database; a block of an image is read from the bucket once per machine and
  kept. Objects that are written once (an image, a part of a snapshot, a version of a pack) are
  read through the cache of the data centre (`src/worker/unchanging.ts`), so the bucket is asked
  once per data centre, not once per machine. Nothing may change under such a key: an image
  with other content gets another name.
- **A read from R2 fails now and then** ("We encountered an internal error. Please try again.
  (10001)"). One such answer ended a machine in the middle of its boot. Reads of images and
  snapshots are tried four times (`retried` in `src/shared/retry.ts`).
- **The first read of the bucket after a cache miss gets no answer.** Seen first as two of
  twelve machines that waited 156 s and 212 s for a group of parts, and explained on
  2026-12-02, when every start from a snapshot took 75 to 150 s and more. In `readUnchanging`,
  a part that the cache did not have was asked of the bucket, and that request never answered
  (kept alive for the 30 s that the platform gives, it neither answered nor failed); a second
  request for the same part, sent later from the same invocation, answered in 0.15 s. It was
  so for 10 of 10, 11 of 11, 18 of 18 and 27 of 27 misses of four machines, whether the bucket
  was asked after the cache or beside it. Without the cache lookup, 5 of 80 reads hung, on
  other parts each time. Through R2's API the same parts came in 1.5 s. A part costs the
  whole wait, because a copy writes its parts in order. And there are always misses: the cache
  of a data centre fills node by node (a part that was just given to it is there when the
  same invocation asks again, and not for the next machine), so the same 17 of Haiku's 111
  parts missed on five starts in a row. Why the platform loses the request is not known. A
  read is asked for a second time after 0.3 s (`HEDGE_MS`, `hedged`), the first answer counts;
  the machine keeps a note of a read that took 10 s (`reading … took …`, `the cache took …`).
  Six machines at once then answered after 9 to 17 s. The 0.3 s are for the answer, which
  comes before the content: waiting that long for the content asked for every pack twice,
  and two packs of 24 MiB do not fit the memory that all objects share. Content can stall too
  (a pack whose bucket had answered in 19 ms took 213 s to arrive): content that has not come
  after 10 s is read again. The engine warns of any wait for a
  part or for the storage of 5 s or more (`SLOW_MS` in `store.ts`), and a warning of the
  engine is kept with the machine.
- **A wait for the storage can take half a minute.** Two of four Lubuntu machines that copied
  their snapshot on 2026-12-02 waited 35 s and 37 s in one `storage.sync()` of 32 MiB, which
  takes 40 to 400 ms otherwise; they answered after 47 s, the others after 10 to 17. The
  engine notes such a wait ("the storage took …"). Not explained, and nothing here avoids it.
- **New code runs interpreted until the engine is loaded again.** A cold boot of a desktop Linux
  executes new code all the time and runs at 30 to 70 million instructions per second. A machine
  from a snapshot starts with the JIT modules of the boot before it.
- **A frame of the screen is bounded work.** Comparing and packing a whole 1024x768 screen takes
  tens of milliseconds in which the guest does not execute, and the engine cannot measure
  them: they count as the guest's time, the measured speed falls, and turns shrink. A frame
  carries at most 128 thousand pixels; the rest of a large change follows in the next frames
  (`src/engine/display.ts`). The rows that wait are read from the memory of the emulator as it
  is then: the array that the device passed is detached when that memory grows, which it does
  after a restore, and a Lubuntu desktop from a snapshot stayed black below row 384. The device
  also says its mode again whenever the guest enables the display; forgetting what the browsers
  have at that left bands black. Timing the screen from the supervisor does not work: its clock
  moves in steps (see above), and two tries with it made the measured rate jump between 1 and
  500 million instructions per second.
- **The time of the guest is computed in the cpu.** A guest that reads a timer in a loop (RDTSC,
  the APIC timer: every delay loop of a kernel) made tens of millions of calls per second from
  WebAssembly into JavaScript for the time. During a turn the clock is in Stratum
  (`clock_begin`, `clock_now`, `clock_end`).
- **Instructions are not time.** A turn of the guest is a number of instructions. Repeated string
  instructions and device accesses in JavaScript count as several (Stratum `count_work`).
- **Turns must stay short.** Nothing else happens in an engine during a turn. A turn is sized by
  the measured speed of the guest; the first turn after the guest changes from fast code to slow
  code is long. The supervisor cannot time a turn: its clock is not real time in
  that loop.
- **A wait for the storage costs 40 to 400 ms, whatever was written.** With a wait after every
  MiB, the 439 waits of a 468 MB snapshot were 17 of its 24 s, and a checkpoint held the guest
  for 0.7 to 1.6 s. An engine without a machine wrote 128 MiB between two waits (2026-12-02); an
  earlier note that 10 MB without `storage.sync()` reset the object did not hold. A running
  machine waits after 8 MiB (`SYNC_BYTES`), an import after 32, and a checkpoint holds the guest
  for 40 to 230 ms.
- **A facet holds about 224 MB** of wasm or JS buffers in an empty probe, and dies before 256 MB.
  An engine cannot read how much it uses. What was measured on 2026-12-01, each on machines
  with 512 MB of guest memory:
  - Pool 128 MiB: `exceededMemory` within a minute. 160 MiB: wasm memory does not grow.
  - Pool 96 MiB: FreeBSD ended as `exceededMemory` after two minutes, antiX and Lubuntu after
    twenty. The pool is 64 MiB.
  - Compiled JIT modules are the other large part. With 8 MiB of them loaded, three of five Slax
    desktops from a snapshot ended as `exceededMemory` within ten minutes, up to six times each.
    With 4, 3 and 2 MiB none of four, four and three did; nor a Lubuntu and a SerenityOS with
    4 MiB, nor three antiX with 8.
  - Measured again on 2026-12-02, with snapshots that are copied behind the machine. An engine
    without a guest to speak of (FreeDOS) held 130 to 140 MB more with 8 MiB of unused modules
    as without: there, a module that never runs costs nothing that can be measured. Four
    desktops in use for 15 minutes with 8 MiB loaded ran 3.7 to 6.7 MiB of it, and none of
    eight ended as `exceededMemory`. With 24 MiB loaded, every engine of antiX and Lubuntu and
    most of Slax did, 18 to 30 times in 13 minutes, mostly while the snapshot was copied and
    also with less than a megabyte run: for a machine with a full pool, a loaded module is
    not free. An engine has 30 to 40 MB to spare while it copies its snapshot and 66 to 75
    after. The page shows what is loaded and what has run under Stats.
  - With modules chosen for the machine, an engine runs all that it loads within a minute of
    use. Lubuntu, Slax and antiX in use, two machines for each size: with 4 MiB no engine
    ended as `exceededMemory`; with 5 MiB one Lubuntu did three times in nine minutes; with 6
    and with 8 MiB, Lubuntu and Slax did every 34 s without end, because an engine that is
    started again gets the same modules. So what an engine can run is between 4 and 5 MiB,
    each MiB costing about ten of memory.
  - The loader took an engine with 48 MiB of modules (2000 of them) and not one with 64: the
    machine then starts without modules ("the engine did not load with its JIT modules").
  A larger pool leaves less for modules that run, and the reverse.
- **Another facet is not a faster place for RAM than SQLite.** An engine reaches a sibling facet
  only through the object that owns both: 7 ms per 64 KiB extent, 1.5 ms when many are asked for at
  once. A SQLite read of an extent in the engine takes 0.05 to 0.3 ms and is synchronous; a write
  with a sync per MiB takes 2.9 ms.
- **Experimental compatibility flags are rejected on deploy** (error 10021). `precise_timers`, which
  would give an engine a clock, is one of them. `udp_ingress` is not.
- **Inbound TCP** reaches the `connect()` handler only through a Spectrum application with a Worker
  origin (Pro or Business zone, one per zone, one port). There is none yet.
- **Runtime WebAssembly compilation is blocked**, in the Worker and in a loaded worker alike
  ("Wasm code generation disallowed by embedder"). Modules compile only when the Worker Loader
  loads them (`{ wasm: ArrayBuffer }`). A compiled module does not go from one isolate to
  another either: returned over RPC it fails with "Unable to deserialize cloned data"
  (measured 2026-12-01). So new compiled code reaches a machine only with a new engine isolate.
- **Compiled JIT modules take about five times their size.** In V8 the modules of a pack took
  twice their bytes when loaded and 4.6 times when compiled, before any of them was optimised
  (Node 22, 306 modules, 8 MB). The cost follows the bytes, not the number of modules: one
  module for all would save nothing.
- **What an object sends waits for its writes.** The platform holds the answers of an object
  and its WebSocket messages until what it wrote before is stored (the output gate). An engine
  that writes all the time is silent: while a snapshot of 712 MB was copied beside a running
  machine, in 11 s, the owner got 15 answers to its calls for a turn, and the browser got no
  message after the first second. A pause for the guest between the parts (`scheduler.wait(0)`,
  36 ms each) gave it 13 runs and made the copy half as long again. So a machine that copies
  its snapshot shows its screen and answers when the copy is done.
- **An engine does not see what else it computes.** Its clock stands still while it computes,
  so the time that a copy or a save takes beside the guest looks, in the time that the owner
  tells, like time that the guest was busy: the clock measured 0 to 5 million instructions per
  second during a copy and gave the guest as little work for half a minute after. The clock
  ignores the told time meanwhile (`Clock.alone`).
- **WebAssembly can wait for a promise** in an engine (2026-12-02): `WebAssembly.Suspending` and
  `WebAssembly.promising` are there and work. An import that is `Suspending` needs a `promising`
  call above it even when it returns a value, and JavaScript frames between the two fail
  ("trying to suspend JS frames"). A machine that continues from a snapshot waits for memory
  this way (see Snapshots). So nothing that JavaScript calls inside the main loop may touch
  guest memory that can be pending: the first version delivered an interrupt inside
  `device_raise_irq`, called by a timer in JavaScript, and six of 25 systems failed at once with
  that error. The main loop costs nothing more for it: 106.4 against 105.7 million interpreted
  instructions per second under Node 25.
- **Where the time of a desktop goes** (2026-12-02, Lubuntu in use, a least-squares fit of
  the cpu time of each turn against what the turn did, 18 samples of 1500 turns):
  interpreting about 60 % (30 ms per million instructions, 33 million a second), loading RAM
  pages about 10 % (0.1 ms each, 15 000 of them for one terminal), compiled code about 8 %
  (3 to 8 ms per million while modules are fresh, 1 to 2 when they are hot), generating
  modules that are not found about 5 % (1 to 2.5 ms each), starting a module that is found
  1 to 8 ms, the rest about 15 %. More than half of the instructions of an application that
  starts are interpreted. The interpreter is in the optimised tier of V8 from the first
  seconds of an engine; the platform's cpu does 0.45 of what the development machine does
  with it. Loading the engine anew neither helped nor hurt as long as it got the same kind of
  modules: six rounds of the same use took 235 s with it and 241 s without (three machines
  each).
- **A smaller pool for more modules buys little.** Lubuntu opening a terminal twice under Node,
  with the modules that fit it best: pool 64 MiB and 4 MiB of modules, 27.5 % of the
  instructions interpreted and 18 300 RAM pages loaded; 48 and 5.5 MiB, 22.3 % and 23 700;
  32 and 7.5 MiB, 18.1 % and 31 800, with seven times the evictions, which are rows written.
  By the costs of the platform that is 14.6 s, 13.5 s and 13.3 s. Of the 14.6 s, 9.5 are the
  interpreter.
- **The bookkeeping of the interpreter is not where its time goes.** It does four hash
  operations for every basic block (`jit_increase_hotness_and_maybe_compile`); an emulator
  without any of it interpreted about 5 % faster.
- **A pack that starts empty is a slow system for whoever uses it next.** On 2026-12-03 the
  packs got another form and other keys (`PACK_FORM`), and every system began without
  modules: KolibriOS had 20 where it had 184, Haiku 243 of 661, the BSDs, Minix, 9front and
  SliTaz none, and they ran interpreted until their owner said so. A snapshot machine that
  idles reports nothing (it never interprets the 100 million instructions that make it
  bring its modules to the pack), so a pack does not fill by itself. The modules of the old
  packs were merged into the new ones the same day: a module without a list of blocks is
  generated in full (Stratum `Blocks::All`), which is what the old ones are. Whoever changes
  what a pack is carries the old modules over in the same change. A pack of more than
  `MAX_PACK_BYTES` must not be written: the Worker holds two of them in memory.
- **The emulator's JavaScript must not compute what a debug build logs.** `dbg_log` and
  `dbg_assert` return at once in a release, but a bundler keeps their arguments: about 300
  places made the hex text of a value for every access to a port (a read of the serial
  port's line status did). Stratum's `tools/build_esm.mjs` makes every such call depend on
  `DEBUG`, and it is gone with its arguments. In a profile of AqeousOS that text was 7 % of
  the time.
- **A guest with two cpus pays for every time slice.** PAUSE ends a slice (see Several cpus),
  so a cpu that waits for a lock has slices of a few instructions, and each ended with a
  call into JavaScript for the timers of the devices: 15 % of the time of AqeousOS in that
  call and 15 % in getting there. The timers now run when 0.05 ms have passed for the guest
  (`TIMERS_STEP_MS`): 301 to 389 M instructions a second under Node, not 147.
- **An edge on a masked line of the I/O APIC is kept**, and delivered when the guest unmasks
  the line. The chip forgets it; QEMU keeps it, and guests are written on QEMU. AqeousOS
  talks to the keyboard before it routes its interrupt: the answer was never fetched, the
  keyboard controller sends nothing while a byte waits, and a freshly booted AqeousOS took
  no key at all. One that was restored did (`next_byte_is_ready` is not saved), so the
  snapshot hid it from the test.
- **What AqeousOS does in QEMU is the measure for it** (`qemu-system-i386 -M pc -smp 2
  -m 3584 -kernel aqeous.bin` with an AHCI disk, 2026-12-03): it shows its prompt and echoes
  keys, and Enter runs nothing. With one cpu it echoes nothing. Here it does the same as with
  two cpus in QEMU.
- **How the pointer feels is frames and the turn.** Measured from the development machine
  with `latency` of `.scratch/use.ts` (a pointer move, then the time until the next
  picture): 20 to 65 ms in the median on twelve systems, and 18 to 28 pictures a second
  while the pointer moves, because a picture was due every 33 ms and a busy guest runs for
  24 ms at a time: every second run. The interval is a sixtieth of a second since
  (`FRAME_INTERVAL_MS`).
- **Linux moves its kernel at every boot, and a boot then finds no compiled code of the boot
  before** (2026-12-03, lab). Kernel address randomisation changes the bytes of every page of
  kernel code. Of the work that two boots of an image interpreted, this much was in the same
  modules: Lubuntu 41 % (first 6 G instructions), antiX 53 %, Slax 79 % (24 G). With `nokaslr`
  on the kernel command line: 100 %, 94 % and 99 %. The catalog edits the boot menus of those
  three images for that (`NOKASLR` in `catalog.ts`). A second boot with the 4 MiB that the
  first boot was worth most in then ran the first 24 G instructions 3.6 to 5.6 times as fast
  under Node and interpreted 4 to 13 % of them, not 99 %. The kernel that the catalog boots
  itself (Linux 6.8) does not move.
- **What a boot needs, one set of modules mostly holds.** In a trace of a Lubuntu boot (74 G
  instructions, in stretches of 2 G): the 4 MiB that are worth most over the whole boot hold
  75 % of the interpreted work; the best 4 MiB for each two stretches, 90 %; for each
  stretch, 94 %; the 4 MiB that fit the stretch before, 63 %. So a booting machine loads by
  the ranking of whole boots (`boot`), not by what it just missed.
- **The interpreter executes about 218 host instructions for a guest instruction** (2026-12-03,
  `perf stat` on an interpreted Linux boot), at 0.13 to 0.18 mispredicted branches: its
  dispatch is predicted, and its time is instructions. They are spread: the instruction
  itself about 60, the loop and the bookkeeping of a run about 39 (a run is 10 instructions
  long), the address of a memory operand about 28, a memory read about 16. Every helper
  returns its value or a page fault through memory (`Result<i32, ()>` on wasm32, also with
  `+multivalue`). Other settings of `wasm-opt` (-O4, more inlining, `--converge`) change
  nothing. `resolve_modrm32` without its jump table is 2 % fewer. The ten most frequent
  opcodes are 43 % of the interpreted instructions of a desktop: no short list of fast paths
  covers them. Compare interpreters with `.scratch/lab/cmp.sh`: the same guest work
  (`LAB_INSTRUCTIONS`) at the same moment on cores of their own; host instructions per guest
  instruction do not move with the load of the machine, cycles do by 15 %.
- **A pack that an older build of the emulator made is no baseline.** A lab pack from before
  the last change of the code generator left 40 % of a launch interpreted, and one that the
  same build made, 17 %. Generate the modules of both sides of a comparison with the build
  that runs them.
- **A cache of decoded instructions makes the interpreter slower** (built and measured
  2026-12-02; the patch is `.scratch/decoded-interpreter/` in Stratum). Every instruction was
  decoded once into a 32-byte record and run from it; 65 536 records, found by address. It
  passed every test and found the record in 95 % of the cases. On do86.dev the first terminal
  of Lubuntu took 21 s instead of 14.6 s (six machines each, same moment). On one pinned core
  of the development machine the same launch took 19 % more processor cycles: the decoding it
  skips is 5.5 G cycles of 64 G, and the lookups cost 12.6 G, because a record is eight times
  the size of its instruction and is not in the processor's cache. Records of one page side by
  side cost 2 % more than no cache, and about the same as no cache on do86.dev. Only a small loop
  gains (a Linux boot, 4 to 9 % fewer cycles). Decoding is about 10 of the 68 cycles of an
  interpreted instruction; the rest is in the instructions themselves.
- **Compare emulators with processor counters, not with a clock.** `perf stat -e cycles:u`
  on a lab run that `taskset` holds on one core repeats within 1 %. Wall times on this machine
  under load said the cache above was 17 % faster. On do86.dev, start the variants at the
  same moment, a few machines each, for several rounds: 15 machines at once doubled the
  times of some. For a profile with function names: `wasm-opt -O3 -g` on the unstripped
  build, then `perf record` on Node with `--perf-basic-prof`.
- **What was tried against the size of modules and dropped**: generated code that calls the
  emulator for every memory access instead of looking the address up first. Modules were
  28 % smaller and a terminal took 7 s instead of 5.5 under Node
  (`.scratch/compact-memory-access.patch` in Stratum). Generating a page from exactly the
  entry points of the stored module found three more modules of 274.
- **The same image elsewhere**: QEMU without hardware virtualisation, on one core of the
  development machine, boots Lubuntu to its desktop in 165 s and opens a terminal in 2.8 s.
  The engine under Node: about 900 s and 5.5 to 7 s. On the platform: 30 minutes and more,
  and 16 to 30 s.
- **A desktop needs more compiled code than an engine holds.** When Lubuntu opened a terminal, it
  interpreted 270 million instructions in 403 pages that had no module loaded; the 104 largest
  of those modules are 4 MiB and cover 37 %. With 4 MiB loaded, desktops in use interpreted 12
  to 40 % of their instructions, with 8 MiB 8 to 30 % (2026-12-02). An interpreted instruction
  takes about twenty times as long, so most of the time of such a guest is still the
  interpreter's.
- **Other modules are another isolate, and the platform moves it once.** Every engine that is
  loaded with other code is a new isolate, and one that computes hard is moved to a process of
  its own some seconds later, which resets the object (see below). Loading the same code
  again is not: sixteen engines that were loaded anew with the same modules were not moved,
  and cold boots of ReactOS, Haiku, SliTaz and the Linux desktops, which load new modules three
  to nine times, were reset as often (2026-12-02). So new modules cost two seconds and a reset:
  a machine should get what it needs when it starts, and seldom after.
- **Bindings for the facet**: `ctx.exports.X({ props })`, not `ctx.exports.X`.
- **Engine logs** reach the Worker log only through the `tails` entrypoint (`EngineLog`), and
  only when an invocation of the engine ends. `wrangler tail` drops events under load, so failed
  invocations are also kept with the machine: `GET /api/machines/<id>` lists them as `failures`.
- **A promise of one Durable Object must not be awaited by another.** All `MachineDO` objects
  share one isolate, so a queue at module scope looks possible. With eight machines starting at
  once, the ones that waited on another object's promise never continued: their engines did not
  load and their requests hung (staging, 2026-12-01).
- **An alarm that throws** is retried with backoff and then not at all. A machine without alarms is
  not saved and never sleeps.
- **No `ImageData`** in Workers. An exception in a timer callback is silent: the machine reports
  failures as its status.
- **The platform moves an engine that computes hard to another process, and resets the object
  for it.** The message is "Durable Object reset because its code was updated." without a
  deployment; the invocations of the engine end as `canceled`, and the constructor of
  `MachineDO` runs again. It happens to a new isolate of the engine, seconds after the guest
  begins to execute without a pause: 4 to 8 s for a guest in a tight loop (`inc ax; jmp`, an
  RDTSC loop, a loop that reads the APIC timer), 25 to 42 s into a cold boot of OpenBSD, where
  its kernel enters delay loops. The same isolate is then left alone: the machine ran on for
  minutes with the same JIT modules. Other JIT modules are other code and a new isolate, which
  can be moved again. It is per object: machines that start while others run are moved too, and
  a few are never moved. Cloudflare describes a detector on branch mispredictions that moves a
  Worker into a process of its own (https://blog.cloudflare.com/spectre-research-with-tu-graz/);
  an emulator looks like what it detects. Nothing in this code prevents it, and nothing here
  tries to. A machine is saved every 5 s in the first minute of an engine and every 15 to 60 s
  later, keeps its JIT modules across the reset (`Stored.pack`), and the browser keeps the
  screen while it reconnects: 1 to 2 s.
- **A deploy rolls out gradually.** For about a minute after `wrangler deploy` returns, some
  requests reach the new version and some the one before. A script that calls a route of the
  new version waits for several answers from it in a row first.
- **Deploys reset running objects**, and for five minutes after one, new objects are reset too
  (invocations end as `canceled`): ten machines that were created four minutes after a deploy
  were all reset in the same second, 285 s after it. That is the documented delay of a code
  update (`durable_objects.code_update_strategy`, 300 s by default). Wait five and a half
  minutes after a deploy and use new machine ids.
- **A disk that the host stores** (`Disk`) has to return an array from `get_state`: the emulator's
  serializer reads its length.

## What a restore has to bring back (2026-12-02)

A machine is restored often: from a snapshot when it is created, from its own checkpoint when
its engine is loaded anew. The engine that restores is a new one, and what the emulator or the
engine decided when the guest booted is not decided again. Three bugs were of this kind, and
the test did not see them because it only looked at the screen:

- **The address of the network card.** The emulator gives a new card a random address, and the
  guest reads it when it boots. A restored card kept the new address of the new engine and
  dropped every frame for the address that the guest uses: the network was dead after any
  restore, unless the guest set the card up again. Linux does when it asks for a lease, which
  is why `e2e.ts` passed. `preserve_mac_from_state_image` makes the card keep the address that
  it was saved with. Snapshots from before 2026-12-02 hold wrong addresses and were published
  again from cold boots (`e2e.ts --cold --publish`).
- **The pointing device.** A guest with a driver for the VMware device (Lubuntu, Slax, antiX,
  SerenityOS, ToaruOS, Redox) takes positions, not movement. The emulator says so on its bus
  when the guest switches the device, and again when the state is restored: a listener has to
  be there before `restore_state`. The page then sends positions and does not capture the
  mouse. The driver reads the position when the PS/2 mouse interrupts, so a position has to
  raise that interrupt (`PS2.mouse_notify` in Stratum).
- **The screen.** A frame carries a bounded part of a change (`FRAME_PIXELS_MAX`), which is
  right for a machine that runs. The first picture of a machine goes out whole
  (`Display.capture(true)`): a machine that copies its snapshot gets few turns, and its
  screen grew band by band for seconds.

`e2e.ts` now moves the pointer of every graphical system and looks whether the screen follows,
and fetches a page on Linux after a restore without asking for a lease again.

## Known issues (2026-12-01)

- 19 of 25 catalog systems boot within seven minutes (table in README.md, 2026-12-01). Not
  FreeBSD, ToaruOS, SliTaz. Slax, antiX and Lubuntu took 30 minutes and more to their desktops
  then. On 2026-12-03, with `nokaslr`, modules by what boots execute and fewer reloads:
  Lubuntu 13 to 17 minutes (1023 s with empty packs, then 782 s and 809 s; a third boot was
  busy for nine and a half minutes and interpreted 10 % of its 69 G instructions), Slax 1326 s,
  then 1059 s and 994 s. What is left is the interpreted tail of a desktop that starts, guest
  memory that pages (the pool is full: 10 to 48 thousand evictions a minute) and the saves.
  A cold Lubuntu ended once with a black, idle screen. antiX never comes to rest, on do86.dev
  as in the lab: its desktop monitor (conky) is about half of its load. Its snapshot, and
  Lubuntu's, are from 2026-12-02; Slax's is from a `nokaslr` boot of 2026-12-03. From their
  snapshots in 10 to 20 s. A snapshot is published with `--publish` of `scripts/e2e.ts` or
  `POST /api/machines/<id>/publish`. A snapshot belongs to a format (`snapshotFormat`: Stratum's
  `STATE_VERSION`, the form of guest RAM in the store and the BIOS files), not to a build: a change of Stratum
  that leaves the saved state alone keeps every snapshot. Whoever changes what `save_state`
  writes raises `STATE_VERSION` in Stratum, and then all of them have to be published again.
- **A machine is reset once when it begins to work hard** (see Platform facts), and it goes back
  to its last save, at most a few seconds old. Measured on 2026-12-01 with 8 cold boots of
  OpenBSD for 180 s: 7 resets. Six machines had one at 32 to 42 s, one had one at 72 s after it
  loaded new JIT modules, one had none. A ninth machine, watched, was reset at 42 s, was back
  after 1.1 s and reached its login prompt at 142 s. The engine before this day's rewrite of
  the turn loop was reset up to 6 times per machine in 160 s, and a machine without saves was
  reset every 30 to 40 s at the same point of its boot.
- **Several cpus** work in the emulator since two fixes in Stratum (PAUSE ends a time slice; the
  power-off patch no longer overwrites the MADT). Measured on staging with `cpus: 2`: Linux reads
  a MADT with two enabled processors, and FreeBSD prints "FreeBSD/SMP: Multiprocessor System
  Detected: 2 CPUs". The catalog's Linux kernel is built for one cpu, and the NetBSD image
  attaches its cpu as "(uniprocessor)". Cpus take turns on one thread, so more of them do not
  make a guest faster.
- **AqeousOS** (2 cpus, SATA, 3.5 GB) boots to its prompt in two seconds and echoes keys.
  Enter runs no command, here as in QEMU (see Platform facts). The test only looked for the
  prompt until 2026-12-03 and did not see that a freshly booted machine took no key.
- **ReactOS** stopped with "Can't load boot driver Intelide.sys" on the image `reactos-v2`, also
  with 64 MB of RAM and without ACPI. The image `reactos-v3` reaches its desktop in under five
  minutes: the catalog has that one. **ToaruOS**: sometimes does not take the key at its boot
  menu. **SliTaz, Slax**: still booting after seven minutes; Slax showed a black 1280x800 screen
  after 23 minutes.
- **Tiny Core 15** panics ("Attempted to kill the idle task"); the catalog has version 11.
- `exceededCpu` ended engines of Haiku, ReactOS and FreeBSD in runs where their alarms were
  broken, and Haiku once later. A cpu-bound Linux ran 177 s without it. Not understood. Browsers
  send an `alive` message every 5 s, since an incoming message renews the budget.

## Build, deploy, test

```sh
bun install
bun run typecheck
bun run deploy                              # build + wrangler deploy
bun scripts/e2e.ts do86.dev [--os a,b] [--seconds N] [--only boot]
bun scripts/e2e.ts do86.dev --cold --only boot               # from the images, not from snapshots
DO86_ADMIN_TOKEN=... bun scripts/e2e.ts <host> --only boot --publish   # snapshots for what boots
bun scripts/shots.ts                        # last e2e screens and boot times → the landing page
bun scripts/images.ts                       # catalog images → R2 bucket do86-assets, images/
```

The admin token is the secret `ADMIN_TOKEN` of the worker (`wrangler secret put ADMIN_TOKEN`).
An image of more than 300 MiB is over wrangler's upload limit; `images.ts` has the deployed
worker copy it (`PUT /api/images/<file>`), given `DO86_HOST` and `DO86_ADMIN_TOKEN`.

Stratum (when the emulator changes):

```sh
cd ../stratum && export PATH=$HOME/.cargo/bin:$PATH
make build/v86.wasm && bun run build:esm
cd ../do86 && bun scripts/vendor.ts
```

## Rules

1. **Never edit `vendor/stratum/libv86.mjs` or `v86.wasm`.** Change Stratum, rebuild, vendor.
2. **No local runtime.** Develop and test on https://do86.dev: there is no other deployment. `scripts/e2e.ts` is the test; it writes the last
   screen of every machine to `.scratch/e2e`. Look at the screens. For profiles there is a lab
   on this machine that runs the engine under Node with SQLite, a downloaded snapshot and a
   pack, without compilation at run time (`.scratch/lab/main.ts`, not in the repository):
   `node --cpu-prof`, or `perf record -k mono` with `node --perf-prof` for the machine code.
3. **Test with new machine ids.** An old machine continues from its checkpoint.
4. **Test KolibriOS, Linux and AqeousOS after any change.** They use different paths: floppy and
   graphics; kernel, serial and network; multiboot, SATA, several cpus and paged memory. Type
   into AqeousOS, from its snapshot and from its image: its prompt alone says little.
5. **A deploy resets running machines to their last save.** New objects are reset for about
   300 s after it, so wait before a test.
6. Scratch files go to `.scratch` (ignored). `/tmp` is RAM on this machine.
