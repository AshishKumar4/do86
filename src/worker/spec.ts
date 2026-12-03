// A machine as a user describes it, checked.

import { z } from "zod";
import { CATALOG, SPEC_LIMITS, type MachineSpec, type MediaSource } from "../shared/catalog";

const MB = 1024 * 1024;

const mediaSource: z.ZodType<MediaSource> = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("bucket"),
    key: z.string().startsWith("images/").max(200),
    edits: z.array(z.object({ at: z.number().int().nonnegative(), text: z.string().max(200) })).max(64).optional(),
  }),
  z.object({ kind: z.literal("url"), url: z.url({ protocol: /^https$/ }).max(2000) }),
  z.object({
    kind: z.literal("parts"),
    base: z.url({ protocol: /^https$/ }).max(2000),
    extension: z.string().max(20),
    size: z.int().positive(),
    partSize: z.int().multipleOf(65536).min(65536).max(4 * MB),
  }),
  z.object({
    kind: z.literal("blank"),
    size: z
      .int()
      .min(SPEC_LIMITS.blankDiskMb.min * MB)
      .max(SPEC_LIMITS.blankDiskMb.max * MB),
  }),
]);

/** A kernel or ramdisk is read before the emulator, which has the decompressor, is loaded. */
const loadedSource = mediaSource.refine(
  (source) => source.kind !== "parts" || !source.extension.endsWith(".zst"),
  "A kernel or ramdisk cannot be a compressed split image",
);

const machineSpec: z.ZodType<MachineSpec> = z.object({
  name: z.string().min(1).max(60),
  memoryMb: z.int().min(SPEC_LIMITS.memoryMb.min).max(SPEC_LIMITS.memoryMb.max),
  videoMemoryMb: z.int().min(SPEC_LIMITS.videoMemoryMb.min).max(SPEC_LIMITS.videoMemoryMb.max),
  cpus: z.int().min(SPEC_LIMITS.cpus.min).max(SPEC_LIMITS.cpus.max),
  acpi: z.boolean(),
  network: z.enum(["ne2k", "virtio", "none"]),
  boot: z.enum(["floppy", "cdrom", "disk"]),
  floppy: mediaSource.optional(),
  cdrom: mediaSource.optional(),
  disk: mediaSource.optional(),
  sata: mediaSource.optional(),
  kernel: z
    .object({
      format: z.enum(["multiboot", "bzimage"]),
      image: loadedSource,
      initrd: loadedSource.optional(),
      commandLine: z.string().max(1000).optional(),
    })
    .optional(),
});

/**
 * The body of the request that creates a machine: a system of the catalog or a description.
 * `snapshot: false`: the system boots from its images, not from where its snapshot was.
 */
const creation = z.union([z.object({ os: z.string(), snapshot: z.literal(false).optional() }), z.object({ spec: machineSpec })]);

/**
 * The machine that a creation request asks for, the system of the catalog that it is (`os`) and
 * whether it boots instead of continuing from the snapshot of that system (`cold`), or the
 * reason why the request is not valid.
 */
export async function specFromRequest(
  request: Request,
): Promise<{ spec: MachineSpec; os: string | null; cold: boolean } | { error: string }> {
  const parsed = creation.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return { error: z.prettifyError(parsed.error) };
  if ("spec" in parsed.data) return { spec: parsed.data.spec, os: null, cold: true };

  const spec = catalogSpec(parsed.data.os);
  if (!spec) return { error: `There is no system "${parsed.data.os}" in the catalog` };
  return { spec, os: parsed.data.os, cold: parsed.data.snapshot === false };
}

const isMachineSpec = (value: unknown): value is MachineSpec => machineSpec.safeParse(value).success;

/**
 * The machine that a snapshot was published as, from the text that its manifest has, or null
 * if the text describes none. The properties stay in their order: the engine continues from a
 * snapshot only where the description of the machine is the same text.
 */
export function publishedSpec(text: string): MachineSpec | null {
  try {
    const value: unknown = JSON.parse(text);
    return isMachineSpec(value) ? value : null;
  } catch {
    return null;
  }
}

/** The machine that a system of the catalog is, or null if there is none of that name. */
function catalogSpec(os: string): MachineSpec | null {
  const entry = Object.hasOwn(CATALOG, os) ? CATALOG[os] : undefined;
  if (!entry) return null;
  const { description: _description, group: _group, ...spec } = entry;
  return spec;
}
