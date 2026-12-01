// What the landing page shows of a system before anybody starts it. previews.json is written by
// scripts/shots.ts from the last end-to-end run.

import previews from "./previews.json";

export interface Preview {
  /** How long the system took to boot in the last test, or null if it did not. */
  bootSeconds: number | null;
  /** There is a picture of its screen: /shots/<key>.png. */
  picture?: boolean;
  /** The last lines of its text screen. */
  text?: string[];
}

export const PREVIEWS: Readonly<Record<string, Preview>> = previews;
