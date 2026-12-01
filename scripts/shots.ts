// Takes what the last end-to-end run saw (.scratch/e2e) to the landing page: the screen of each
// system that booted, as a picture or as its text, and how long it took.
// Usage: bun scripts/shots.ts

import { cp } from "node:fs/promises";
import { CATALOG } from "../src/shared/catalog";
import type { Preview } from "../src/client/previews";

const root = new URL("..", import.meta.url).pathname;
const results: Array<{
  os: string;
  bootedBy: "serial" | "text" | "graphics" | null;
  bootSeconds: number | null;
  screen: string;
  serialTail: string;
}> = await Bun.file(`${root}.scratch/e2e/results.json`).json();
const previewsFile = `${root}src/client/previews.json`;
const previews: Record<string, Preview> = (await Bun.file(previewsFile).exists()) ? await Bun.file(previewsFile).json() : {};
const TEXT_LINES = 14;

for (const result of results) {
  if (!Object.hasOwn(CATALOG, result.os)) continue;
  if (result.bootSeconds === null) {
    // The picture of an earlier run stays; the time does not
    previews[result.os] = { ...previews[result.os], bootSeconds: null };
    continue;
  }
  const preview: Preview = { bootSeconds: result.bootSeconds };
  const picture = `${root}.scratch/e2e/${result.os}.png`;
  // A system with a console on a serial port only shows its boot messages on the screen
  const text = result.screen.trim() || result.serialTail.replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, "").replaceAll("\r", "").trim();
  // A system that showed its boot on the serial port may have nothing on its screen
  if (result.bootedBy === "graphics" && (await Bun.file(picture).exists())) {
    await cp(picture, `${root}src/client/shots/${result.os}.png`);
    preview.picture = true;
  } else if (text) {
    preview.text = text
      .split("\n")
      .filter((line) => line.trim() !== "")
      .slice(-TEXT_LINES);
  }
  previews[result.os] = preview;
}

await Bun.write(previewsFile, `${JSON.stringify(previews, null, 1)}\n`);
console.log(Object.entries(previews).map(([os, preview]) => `${os}: ${preview.bootSeconds ?? "-"} s`).join(", "));
