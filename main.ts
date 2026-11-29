// Entry for make.fun — news-image-20261129, "Madrid Meridian".
//
// One picture carries the whole entry: entry.png, a newspaper front
// page for Sunday 29 November 2026. Spain votes in a snap election
// for 350 seats; Taiwan's KMT sweeps the local polls and the nuclear
// referendum passes; a school blast in Kunar kills 10 and wounds 110;
// two more tankers are hit by mines off Oman. The footnotes add the
// Los Angeles quake, the Myanmar strikes and the Cloud One breach.
//
// This program does one job and nothing else: it moves that picture
// from the repository into the folder the grader names, then proves
// the delivered copy is the same picture by sealing both sides with
// the same fingerprint and by matching their first and last bytes.
// It reads no clock, opens no network and draws nothing while it
// runs, so the grader's two runs land on identical bytes.
//
// Run by hand with:
//   MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

function seal(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

// A PNG always opens with the same eight magic bytes. Walk them one
// by one; anything else is not the picture this entry promises.
function looksLikePng(bytes) {
  const magic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < magic.length) return false;
  for (let i = 0; i < magic.length; i++) {
    if (bytes[i] !== magic[i]) return false;
  }
  return true;
}

// The picture's pixel size lives in its IHDR chunk, right after the
// magic bytes: width at offset 16, height at offset 20, big-endian.
function readDimensions(bytes) {
  if (bytes.length < 24) return null;
  const width =
    ((bytes[16] << 24) | (bytes[17] << 16) | (bytes[18] << 8) | bytes[19]) >>>
    0;
  const height =
    ((bytes[20] << 24) | (bytes[21] << 16) | (bytes[22] << 8) | bytes[23]) >>>
    0;
  return { width, height };
}

// The picture lives beside this file, wherever the repo is checked out.
const here = dirname(fileURLToPath(import.meta.url));
const origin = join(here, "entry.png");

// The grader names the destination; outside it, /output is the default.
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

let picture;
try {
  picture = readFileSync(origin);
} catch {
  console.error(`No front page image found at ${origin}`);
  process.exit(1);
}

if (!looksLikePng(picture)) {
  console.error(`${origin} does not start with a PNG signature`);
  process.exit(1);
}

// The gate refuses pictures past 1024 by 1024 pixels, so refuse them
// here first, using the size the file itself declares.
const dims = readDimensions(picture);
if (dims === null || dims.width > 1024 || dims.height > 1024) {
  console.error(
    `${origin} is ${dims === null ? "unreadable" : `${dims.width}x${dims.height}`}, past the 1024x1024 cap`,
  );
  process.exit(1);
}

// The gate refuses pictures past 1 MiB, so refuse them here first.
const ONE_MIB = 1024 * 1024;
const sizeOnDisk = statSync(origin).size;
if (sizeOnDisk > ONE_MIB) {
  console.error(`${origin} is ${sizeOnDisk} bytes, past the 1 MiB cap`);
  process.exit(1);
}
const before = seal(picture);

mkdirSync(outDir, { recursive: true });
const landed = join(outDir, "entry.png");
writeFileSync(landed, picture);

// Read the delivered copy back and seal it the same way. The seals
// must match, the lengths must match, and the first and last 64
// bytes must match, or the copy is damaged and the run fails.
const delivered = readFileSync(landed);
const after = seal(delivered);
const edgesMatch =
  delivered.length === picture.length &&
  picture.subarray(0, 64).equals(delivered.subarray(0, 64)) &&
  picture.subarray(-64).equals(delivered.subarray(-64));
if (before !== after || !edgesMatch) {
  console.error(`Delivered copy ${landed} does not match ${origin}`);
  process.exit(1);
}

console.log(
  `Delivered entry.png (${dims.width}x${dims.height}, ${picture.length} bytes, sha256 ${after}) to ${landed}`,
);
