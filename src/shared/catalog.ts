// The machines that do86 offers, and the shape of a machine that a user describes.

/** Where the bytes of a disk, a CD or a kernel come from. */
export type MediaSource =
  /** An object in the images bucket. */
  | { kind: "bucket"; key: string }
  /** A server that answers HTTP range requests. */
  | { kind: "url"; url: string }
  /**
   * An image split into files of one size (the layout of the v86 image host): part n is
   * `${base}${n * partSize}-${(n + 1) * partSize}${extension}`, zstd-compressed when the
   * extension ends in .zst.
   */
  | { kind: "parts"; base: string; extension: string; size: number; partSize: number }
  /** A disk of zeros. */
  | { kind: "blank"; size: number };

export interface MachineSpec {
  name: string;
  /** What the guest sees. The host keeps a part of it resident and pages the rest. */
  memoryMb: number;
  videoMemoryMb: number;
  cpus: number;
  acpi: boolean;
  network: "ne2k" | "virtio" | "none";
  /** The first device that the BIOS boots from. A kernel, when given, is started directly. */
  boot: "floppy" | "cdrom" | "disk";
  floppy?: MediaSource;
  cdrom?: MediaSource;
  /** The first IDE hard disk. */
  disk?: MediaSource;
  /** A disk on the AHCI controller. */
  sata?: MediaSource;
  kernel?: {
    format: "multiboot" | "bzimage";
    image: MediaSource;
    initrd?: MediaSource;
    commandLine?: string;
  };
}

export interface CatalogEntry extends MachineSpec {
  description: string;
  group: "Featured" | "Linux" | "BSD and Unix" | "Desktops" | "Small systems";
}

const MB = 1024 * 1024;
const COPY_SH = "https://i.copy.sh/";

const bucket = (file: string): MediaSource => ({ kind: "bucket", key: `images/${file}` });
const parts = (directory: string, extension: string, size: number): MediaSource => ({
  kind: "parts",
  base: `${COPY_SH}${directory}/`,
  extension,
  size,
  partSize: MB,
});

const pc = {
  videoMemoryMb: 8,
  cpus: 1,
  acpi: false,
  network: "ne2k",
} as const;

export const CATALOG: Record<string, CatalogEntry> = {
  kolibri: {
    ...pc,
    name: "KolibriOS",
    description: "A complete graphical desktop from a 1.44 MB floppy, written in assembly.",
    group: "Featured",
    memoryMb: 64,
    boot: "floppy",
    floppy: bucket("kolibri.img"),
  },
  linux: {
    ...pc,
    name: "Linux 6.8",
    description: "A Buildroot system with a current kernel. Boots to a shell on the screen and the serial port.",
    group: "Featured",
    memoryMb: 64,
    boot: "disk",
    kernel: {
      format: "bzimage",
      image: bucket("buildroot-bzimage68.bin"),
      commandLine: "tsc=reliable mitigations=off random.trust_cpu=on console=tty0 console=ttyS0",
    },
  },
  freedos: {
    ...pc,
    name: "FreeDOS",
    description: "The open-source DOS, from a 720 KB floppy.",
    group: "Featured",
    memoryMb: 32,
    boot: "floppy",
    floppy: bucket("freedos722.img"),
  },
  aqeous: {
    ...pc,
    name: "AqeousOS",
    description: "A hobby kernel with its own window system, SMP scheduler, AHCI driver and file system.",
    group: "Featured",
    memoryMb: 3584,
    cpus: 2,
    acpi: true,
    boot: "disk",
    kernel: { format: "multiboot", image: bucket("aqeous.bin") },
    sata: bucket("aqeous-disk.img"),
  },
  reactos: {
    ...pc,
    name: "ReactOS",
    description: "An open-source system that runs Windows programs and drivers.",
    group: "Desktops",
    memoryMb: 512,
    acpi: true,
    boot: "disk",
    disk: parts("reactos-v3", ".img", 734003200),
  },
  haiku: {
    ...pc,
    name: "Haiku",
    description: "The open-source successor of BeOS.",
    group: "Desktops",
    memoryMb: 512,
    acpi: true,
    boot: "disk",
    disk: parts("haiku-v5", ".img", 1342177280),
  },
  serenity: {
    ...pc,
    name: "SerenityOS",
    description: "A graphical Unix-like system with a 90s look, built from scratch.",
    group: "Desktops",
    memoryMb: 512,
    boot: "disk",
    disk: parts("serenity-v3", ".img.zst", 734003200),
  },
  dsl: {
    ...pc,
    name: "Damn Small Linux",
    description: "A 50 MB live CD with a Fluxbox desktop, a browser and office tools.",
    group: "Linux",
    memoryMb: 256,
    boot: "cdrom",
    cdrom: bucket("dsl-4.11.rc2.iso"),
  },
  tinycore: {
    ...pc,
    name: "Tiny Core Linux 11",
    description: "A minimal Linux with the FLWM desktop and a package manager.",
    group: "Linux",
    memoryMb: 256,
    boot: "disk",
    disk: bucket("TinyCore-11.0.iso"),
  },
  slax: {
    ...pc,
    name: "Slax 12",
    description: "Debian 12 with the Fluxbox desktop, a browser and apt. Takes long to boot without a snapshot.",
    group: "Linux",
    memoryMb: 512,
    videoMemoryMb: 16,
    acpi: true,
    boot: "cdrom",
    cdrom: bucket("slax-32bit-debian-12.2.0.iso"),
  },
  antix: {
    ...pc,
    name: "antiX 26",
    description: "Debian without systemd, with the IceWM desktop. Takes long to boot without a snapshot.",
    group: "Linux",
    memoryMb: 512,
    videoMemoryMb: 16,
    acpi: true,
    boot: "cdrom",
    cdrom: bucket("antiX-26.1_386-full.iso"),
  },
  lubuntu: {
    ...pc,
    name: "Lubuntu 18.04",
    description: "The last Ubuntu for 32-bit PCs, with the LXDE desktop. Takes long to boot without a snapshot.",
    group: "Linux",
    memoryMb: 1024,
    videoMemoryMb: 16,
    acpi: true,
    boot: "cdrom",
    cdrom: bucket("lubuntu-18.04.5-desktop-i386.iso"),
  },
  slitaz: {
    ...pc,
    name: "SliTaz",
    description: "A small, fast rolling-release desktop Linux.",
    group: "Linux",
    memoryMb: 512,
    boot: "disk",
    disk: bucket("slitaz-rolling-2024.iso"),
  },
  linux4: {
    ...pc,
    name: "Linux 4",
    description: "A text-mode kernel with BusyBox on a 7 MB CD.",
    group: "Linux",
    memoryMb: 64,
    boot: "cdrom",
    cdrom: bucket("linux4.iso"),
  },
  openbsd: {
    ...pc,
    name: "OpenBSD",
    description: "The security-focused BSD, installed on a 1 GB disk.",
    group: "BSD and Unix",
    memoryMb: 256,
    acpi: true,
    boot: "disk",
    disk: parts("openbsd", ".img", 1073741824),
  },
  netbsd: {
    ...pc,
    name: "NetBSD",
    description: "The portable BSD.",
    group: "BSD and Unix",
    memoryMb: 256,
    boot: "disk",
    disk: parts("netbsd", ".img", 511000064),
  },
  freebsd: {
    ...pc,
    name: "FreeBSD",
    description: "FreeBSD on a 2 GB disk.",
    group: "BSD and Unix",
    memoryMb: 256,
    boot: "disk",
    disk: parts("freebsd", ".img", 2147483648),
  },
  plan9: {
    ...pc,
    name: "9front",
    description: "The actively developed fork of Plan 9 from Bell Labs.",
    group: "BSD and Unix",
    memoryMb: 128,
    acpi: true,
    boot: "disk",
    disk: parts("9front-10931.386", ".iso", 489453568),
  },
  minix: {
    ...pc,
    name: "MINIX 3",
    description: "The microkernel system by Andrew Tanenbaum.",
    group: "BSD and Unix",
    memoryMb: 256,
    boot: "cdrom",
    cdrom: parts("minix-3.3.0", ".iso", 605581312),
  },
  helenos: {
    ...pc,
    name: "HelenOS",
    description: "A research microkernel system with its own graphical interface.",
    group: "Small systems",
    memoryMb: 256,
    boot: "cdrom",
    cdrom: bucket("HelenOS-0.14.1-ia32.iso"),
  },
  redox: {
    ...pc,
    name: "Redox",
    description: "A microkernel system written in Rust.",
    group: "Desktops",
    memoryMb: 1024,
    acpi: true,
    boot: "disk",
    disk: parts("redox_demo_i686_2024-09-07_1225_harddrive", ".img", 671088640),
  },
  toaruos: {
    ...pc,
    name: "ToaruOS",
    description: "A hobby system with a composited desktop, built from scratch.",
    group: "Small systems",
    memoryMb: 512,
    acpi: true,
    boot: "cdrom",
    cdrom: bucket("toaruos-1.6.1-core.iso"),
  },
  tilck: {
    ...pc,
    name: "Tilck",
    description: "A small kernel that runs Linux programs.",
    group: "Small systems",
    memoryMb: 128,
    boot: "disk",
    disk: bucket("tilck.img"),
  },
  mikeos: {
    ...pc,
    name: "MikeOS",
    description: "A 16-bit real-mode system for learning assembly.",
    group: "Small systems",
    memoryMb: 32,
    boot: "cdrom",
    cdrom: bucket("mikeos.iso"),
  },
  elks: {
    ...pc,
    name: "ELKS",
    description: "Linux for 16-bit processors.",
    group: "Small systems",
    memoryMb: 32,
    boot: "disk",
    disk: bucket("elks-hd32-fat.img"),
  },
};

export const DEFAULT_MACHINE = "kolibri";

/** Limits for a machine that a user describes. */
export const SPEC_LIMITS = {
  memoryMb: { min: 16, max: 3584 },
  videoMemoryMb: { min: 2, max: 16 },
  cpus: { min: 1, max: 8 },
  // A disk is kept twice where the guest rewrites it, in a database of at most 10 GB
  blankDiskMb: { min: 1, max: 2048 },
} as const;
