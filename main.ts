// Entry for make.fun — news-image-20261129, "Madrid Meridian" v2.
//
// The whole entry is one picture: entry.png, a dense newspaper front
// page for Sunday 29 November 2026 with 44 dated stories — Spain votes
// in a snap election, Taiwan's final count, two tankers mined off
// Hormuz, and 41 more, each numbered with a status badge and a source,
// plus a region bar, an hour-by-hour timeline, a numbers strip, a
// world map with pins, and a DATE CHECK footer.
//
// This program has a single duty: carry that picture from the
// repository into the folder the grader names, and prove the copy
// arrived whole. It never touches the clock or the network, and it
// draws nothing, so the grader's two runs land on identical bytes.
//
// Run by hand with:
//   MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

// Walk the PNG chunk list from the front. The first chunk must be
// IHDR, 13 bytes long, and it carries the pixel size, bit depth and
// colour type the gate cares about.
function readHeader(bytes) {
  if (bytes.length < 33) return null;
  if (!bytes.subarray(0, 8).equals(PNG_SIGNATURE)) return null;
  if (bytes.readUInt32BE(8) !== 13) return null;
  if (bytes.toString("ascii", 12, 16) !== "IHDR") return null;
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
    bitDepth: bytes[24],
    colorType: bytes[25],
  };
}

function fingerprint(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

// A well-formed PNG ends with a 12-byte IEND chunk: length 0, the
// letters IEND, and its CRC. Anything else means the file was cut
// short on the way here.
function endsWithIend(bytes) {
  if (bytes.length < 12) return false;
  const tail = bytes.subarray(-12);
  return (
    tail.readUInt32BE(0) === 0 && tail.toString("ascii", 4, 8) === "IEND"
  );
}

const here = dirname(fileURLToPath(import.meta.url));
const origin = join(here, "entry.png");
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

let picture;
try {
  picture = readFileSync(origin);
} catch {
  console.error(`No front page image found at ${origin}`);
  process.exit(1);
}

const header = readHeader(picture);
if (header === null) {
  console.error(`${origin} is not a PNG with a readable IHDR chunk`);
  process.exit(1);
}

// The gate refuses pictures past 1024 by 1024, so refuse them here.
if (header.width > 1024 || header.height > 1024) {
  console.error(
    `${origin} is ${header.width}x${header.height}, past the 1024x1024 cap`,
  );
  process.exit(1);
}

// Only 8-bit truecolour or truecolour-with-alpha pictures are
// accepted here; anything else is not the front page this entry
// promises.
if (header.bitDepth !== 8 || (header.colorType !== 2 && header.colorType !== 6)) {
  console.error(
    `${origin} has bit depth ${header.bitDepth} and colour type ${header.colorType}`,
  );
  process.exit(1);
}

if (!endsWithIend(picture)) {
  console.error(`${origin} does not end with an IEND chunk`);
  process.exit(1);
}

// The gate refuses pictures past 1 MiB, so refuse them here first,
// measured from the bytes in hand rather than the disk.
const ONE_MIB = 1024 * 1024;
if (picture.length > ONE_MIB) {
  console.error(`${origin} is ${picture.length} bytes, past the 1 MiB cap`);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
const landed = join(outDir, "entry.png");
copyFileSync(origin, landed);

// Read the delivered copy back. The seals must match and the whole
// buffer must compare equal, or the copy is damaged and the run fails.
const delivered = readFileSync(landed);
const before = fingerprint(picture);
const after = fingerprint(delivered);
if (before !== after || !picture.equals(delivered)) {
  console.error(`Delivered copy ${landed} does not match ${origin}`);
  process.exit(1);
}

console.log(
  `Delivered entry.png (${header.width}x${header.height}, ${picture.length} bytes, sha256 ${after}) to ${landed}`,
);
