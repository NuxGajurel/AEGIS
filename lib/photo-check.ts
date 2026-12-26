// Judges whether a document photo can be read. Runs in the browser for instant
// advice and again on the server, whose answer is the one that counts.
// It says nothing about whether a document is genuine.

export type Tile = "clear" | "blurred" | "blank";
export type PhotoCheck = { readable: boolean; problems: string[]; tiles: Tile[]; columns: number };

export const CHECK_SIZE = 1400;
const COLUMNS = 6, ROWS = 4;
/** Below this, letter edges are smeared. Calibrated in tests/unit.test.mts. */
export const SHARPNESS_FLOOR = 0.02;

// Camera grain has hard edges too, and would make a blurred photo look sharp.
// Smooth it first, then measure what is left in the emptiest parts of the page.
function edges(gray: Uint8Array | Uint8ClampedArray, w: number, h: number) {
  const soft = new Float32Array(w * h), energy = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    soft[i] = (4 * gray[i] + 2 * (gray[i - 1] + gray[i + 1] + gray[i - w] + gray[i + w])
      + gray[i - w - 1] + gray[i - w + 1] + gray[i + w - 1] + gray[i + w + 1]) / 16;
  }
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    const i = y * w + x;
    energy[i] = (4 * soft[i] - soft[i - 1] - soft[i + 1] - soft[i - w] - soft[i + w]) ** 2;
  }
  const B = 24, blocks: number[] = [];
  for (let y = 2; y + B < h - 2; y += B) for (let x = 2; x + B < w - 2; x += B) {
    let e = 0;
    for (let j = 0; j < B; j++) for (let k = 0; k < B; k++) e += energy[(y + j) * w + x + k];
    blocks.push(e / (B * B));
  }
  blocks.sort((a, b) => a - b);
  return { energy, grain: blocks[Math.floor(blocks.length * 0.12)] ?? 0 };
}

/** `gray` holds one byte per pixel, scaled so the long side is at most CHECK_SIZE. */
export function checkPhoto(gray: Uint8Array | Uint8ClampedArray, width: number, height: number): PhotoCheck {
  const problems: string[] = [];
  const tiles: Tile[] = [];
  let sum = 0, blown = 0;
  for (let i = 0; i < width * height; i++) { sum += gray[i]; if (gray[i] >= 253) blown++; }

  const { energy, grain } = edges(gray, width, height);
  const tw = Math.floor(width / COLUMNS), th = Math.floor(height / ROWS);
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLUMNS; tx++) {
    let n = 0, s = 0, s2 = 0, e2 = 0;
    for (let y = ty * th; y < (ty + 1) * th; y++) for (let x = tx * tw; x < (tx + 1) * tw; x++) {
      const i = y * width + x, v = gray[i];
      n++; s += v; s2 += v * v; e2 += energy[i];
    }
    const variance = s2 / n - (s / n) ** 2;
    // Edge energy relative to contrast: dim but sharp text still counts as sharp.
    tiles.push(variance < 160 ? "blank" : Math.max(0, e2 / n - grain * 1.25) / variance >= SHARPNESS_FLOOR ? "clear" : "blurred");
  }

  const written = tiles.filter((t) => t !== "blank").length;
  const blurred = tiles.filter((t) => t === "blurred").length;
  if (Math.max(width, height) < 1000) problems.push("small");
  if (sum / (width * height) < 55) problems.push("dark");
  if (blown / (width * height) > 0.08) problems.push("glare");
  if (written < 3) problems.push("empty");
  else if (blurred / written > 0.4) problems.push("blurred");
  return { readable: problems.length === 0, problems, tiles, columns: COLUMNS };
}
