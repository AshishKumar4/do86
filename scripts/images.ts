// Puts the images that the catalog boots from the bucket into the bucket.
// Usage: bun scripts/images.ts [key ...]   (default: every image of the catalog)
//
// An image of more than 300 MiB is too large for wrangler. The deployed worker copies it from
// its URL into the bucket: set DO86_HOST and DO86_ADMIN_TOKEN for that.

import { mkdir } from "node:fs/promises";
import { $ } from "bun";
import { CATALOG, type MediaSource } from "../src/shared/catalog";

const BUCKET = "do86-assets";
const WRANGLER_MAX_BYTES = 300 * 1024 * 1024;
const root = new URL("..", import.meta.url).pathname;
const downloads = `${root}.scratch/images`;

const COPY_SH = "https://i.copy.sh/";

/**
 * Where each image of the bucket comes from: a URL, a file of this repository, or its bytes.
 * An image never changes under its name: machines read it through a cache that keeps it for a
 * year (src/worker/unchanging.ts). An image with other content gets another name.
 */
const ORIGINS: Record<string, string | (() => Uint8Array)> = {
  "images/kolibri.img": `${COPY_SH}kolibri.img`,
  "images/buildroot-bzimage68.bin": `${COPY_SH}buildroot-bzimage68.bin`,
  "images/freedos722.img": `${COPY_SH}freedos722.img`,
  "images/aqeous.bin": `${root}images/aqeous.bin`,
  "images/aqeous-disk.img": () => aqeousDisk(32 * 1024 * 1024),
  "images/dsl-4.11.rc2.iso": `${COPY_SH}dsl-4.11.rc2.iso`,
  "images/TinyCore-11.0.iso": `${COPY_SH}TinyCore-11.0.iso`,
  "images/slax-32bit-debian-12.2.0.iso": "https://ftp.sh.cvut.cz/slax/Slax-12.x/slax-32bit-debian-12.2.0.iso",
  "images/antiX-26.1_386-full.iso": "https://mirror.math.princeton.edu/pub/mxlinux-iso/ANTIX/Final/antiX-26.1/antiX-26.1_386-full.iso",
  "images/lubuntu-18.04.5-desktop-i386.iso": "https://cdimage.ubuntu.com/lubuntu/releases/18.04/release/lubuntu-18.04.5-desktop-i386.iso",
  "images/slitaz-rolling-2024.iso": `${COPY_SH}slitaz-rolling-2024.iso`,
  "images/linux4.iso": `${COPY_SH}linux4.iso`,
  "images/HelenOS-0.14.1-ia32.iso": `${COPY_SH}HelenOS-0.14.1-ia32.iso`,
  "images/toaruos-1.6.1-core.iso": `${COPY_SH}toaruos-1.6.1-core.iso`,
  "images/tilck.img": `${COPY_SH}tilck.img`,
  "images/mikeos.iso": `${COPY_SH}mikeos.iso`,
  "images/elks-hd32-fat.img": `${COPY_SH}elks-hd32-fat.img`,
};

/**
 * A disk with the file system of AqeousOS, empty. The kernel does not start on a blank disk.
 * Its ext2 differs from the standard: the structures hold sector numbers, inodes are 140 bytes,
 * and a directory ends at the first entry with length zero.
 */
function aqeousDisk(size: number): Uint8Array {
  const BLOCK = 1024;
  const SECTOR = 512;
  const INODE_BYTES = 140;
  const INODES = 214;
  const inodeTableBlocks = Math.floor((INODES * INODE_BYTES) / BLOCK);
  const blocks = size / BLOCK;

  const superblockSector = 2;
  const groupSector = 4;
  const blockBitmapSector = 6;
  const inodeBitmapSector = 8;
  const inodeTableSector = 10;
  const rootDirectorySector = inodeTableSector + inodeTableBlocks * 2;

  const disk = new Uint8Array(size);
  const view = new DataView(disk.buffer);
  const u16 = (at: number, value: number) => view.setUint16(at, value, true);
  const u32 = (at: number, value: number) => view.setUint32(at, value, true);
  const text = (at: number, value: string) => disk.set(new TextEncoder().encode(value), at);

  const superblock = superblockSector * SECTOR;
  u32(superblock, INODES);
  u32(superblock + 4, blocks);
  u32(superblock + 12, blocks - 40); // free blocks
  u32(superblock + 16, INODES - 2); // free inodes
  u32(superblock + 20, superblockSector);
  u32(superblock + 24, BLOCK);
  u32(superblock + 32, blocks); // blocks per group: one group
  u32(superblock + 40, INODES);
  u16(superblock + 54, 20); // maximal mount count
  u16(superblock + 56, 0xef53); // magic
  u16(superblock + 60, 1); // on errors: continue
  u32(superblock + 68, 3600); // check interval
  u32(superblock + 72, 5); // creator
  u16(superblock + 88, INODE_BYTES);
  text(superblock + 120, "Primary");

  const group = groupSector * SECTOR;
  u32(group, blockBitmapSector);
  u32(group + 4, inodeBitmapSector);
  u32(group + 8, inodeTableSector);
  u16(group + 12, (blocks - (3 + inodeTableBlocks + 1)) & 0xffff); // free blocks
  u16(group + 14, INODES - 2);
  u16(group + 16, 1); // directories
  u32(group + 20, inodeTableBlocks);
  u32(group + 24, groupSector);

  // The first data block and inode 1 are in use
  disk[blockBitmapSector * SECTOR] = 0x80;
  disk[inodeBitmapSector * SECTOR] = 0x80;

  const DIRECTORY = 2;
  const MODE = 0o755;
  const inode = (number: number, bytes: number, sectors: number, firstSector: number) => {
    const at = inodeTableSector * SECTOR + number * INODE_BYTES;
    disk[at] = 0x53; // magic
    u32(at + 4, number);
    u16(at + 8, MODE);
    u32(at + 12, DIRECTORY);
    u32(at + 20, bytes);
    u16(at + 42, 2); // links
    u16(at + 44, sectors);
    u16(at + 48, 5); // creator
    u32(at + 52, firstSector);
  };
  inode(0, 0, 0, 0); // the parent of the root: an empty directory
  inode(1, BLOCK, 2, rootDirectorySector);

  // Entries of the root directory: inode, length (9 + length of the name), name length, type, name
  const HARD_LINK = 8;
  const entry = (at: number, name: string) => {
    u32(at, 1);
    u16(at + 4, 9 + name.length);
    disk[at + 6] = name.length;
    disk[at + 7] = HARD_LINK;
    text(at + 8, name);
    return at + 9 + name.length;
  };
  entry(entry(rootDirectorySector * SECTOR, "."), "..");

  return disk;
}

const bucketKeys = (source: MediaSource | undefined) => (source?.kind === "bucket" ? [source.key] : []);
const needed = new Set(
  Object.values(CATALOG).flatMap((entry) =>
    [entry.floppy, entry.cdrom, entry.disk, entry.sata, entry.kernel?.image, entry.kernel?.initrd].flatMap(bucketKeys),
  ),
);
const unknown = [...needed].filter((key) => !Object.hasOwn(ORIGINS, key));
if (unknown.length > 0) throw new Error(`The catalog uses images without an origin: ${unknown.join(", ")}`);

async function download(url: string, file: string): Promise<void> {
  if (await Bun.file(file).exists()) return;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: status ${response.status}`);
  await Bun.write(file, response);
}

/** Have the deployed worker copy an image that is too large for wrangler. An image that is there stays. */
async function copyThroughWorker(key: string, url: string): Promise<void> {
  const { DO86_HOST: host, DO86_ADMIN_TOKEN: token } = process.env;
  if (!host || !token) throw new Error(`${key} is too large for wrangler: set DO86_HOST and DO86_ADMIN_TOKEN to copy it`);
  const copied = await fetch(`https://${host}/api/${key}`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ url }),
  });
  console.log(`${key}: ${copied.status} ${await copied.text()}`);
  if (!copied.ok && copied.status !== 409) throw new Error(`Copying ${key} failed`);
}

await mkdir(downloads, { recursive: true });
for (const key of Bun.argv.length > 2 ? Bun.argv.slice(2) : needed) {
  const origin = ORIGINS[key];
  if (origin === undefined) throw new Error(`There is no image ${key}`);

  let file = `${downloads}/${key.replaceAll("/", "_")}`;
  if (typeof origin === "function") {
    await Bun.write(file, origin());
  } else if (origin.startsWith("http")) {
    const head = await fetch(origin, { method: "HEAD" });
    const length = head.ok ? head.headers.get("Content-Length") : null;
    // A server that does not say how large the image is: the download shows it
    if (length === null) await download(origin, file);
    if ((length === null ? Bun.file(file).size : Number(length)) > WRANGLER_MAX_BYTES) {
      await copyThroughWorker(key, origin);
      continue;
    }
    await download(origin, file);
  } else {
    file = origin;
  }
  if (Bun.file(file).size > WRANGLER_MAX_BYTES) {
    throw new Error(`${key} is over the limit of wrangler and has no URL that the worker could copy it from`);
  }

  console.log(`${key} (${Bun.file(file).size} bytes)`);
  await $`bunx wrangler r2 object put ${BUCKET}/${key} --file ${file} --remote`.quiet();
}
