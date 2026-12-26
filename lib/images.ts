import "server-only";
import path from "node:path";
import sharp from "sharp";
import { CHECK_SIZE, checkPhoto } from "./photo-check";

const LIMIT = 50_000_000; // pixels: stops small files that unpack into huge images

/** Decodes and re-encodes, which drops GPS and camera data and anything hidden in the file. */
export async function readPhoto(input: Buffer) {
  const meta = await sharp(input, { limitInputPixels: LIMIT }).metadata();
  if (!["jpeg", "png", "webp"].includes(meta.format ?? "")) throw new Error("unsupported");
  const image = await sharp(input, { limitInputPixels: LIMIT }).rotate().flatten({ background: "#fff" })
    .resize(2200, 2200, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer();
  const { data, info } = await sharp(image).resize(CHECK_SIZE, CHECK_SIZE, { fit: "inside", withoutEnlargement: true })
    .greyscale().raw().toBuffer({ resolveWithObject: true });
  return { image, check: checkPhoto(data, info.width, info.height) };
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Writes the recipient and purpose across the picture, as people do on paper photocopies. */
export async function stampCopy(image: Buffer, lines: string[]) {
  const { width = 1000, height = 700 } = await sharp(image).metadata();
  const label = await sharp({
    text: {
      text: `<span foreground="#1d2b7a">${lines.map(escape).join("\n")}</span>`,
      font: "Mukta SemiBold", fontfile: path.join(process.cwd(), "assets", "Mukta-SemiBold.ttf"),
      width: Math.round(width * 0.62), rgba: true, align: "centre", dpi: Math.max(72, Math.round(width / 5)),
    },
  }).png().toBuffer();
  const tile = await sharp(label)
    .extend({ top: Math.round(height * 0.05), bottom: Math.round(height * 0.05), left: 30, right: 30, background: "#0000" })
    .rotate(-18, { background: "#0000" })
    .resize(width, height, { fit: "inside", withoutEnlargement: true })
    .composite([{ input: Buffer.from([255, 255, 255, 110]), raw: { width: 1, height: 1, channels: 4 }, tile: true, blend: "dest-in" }])
    .png().toBuffer();
  return sharp(image).composite([{ input: tile, tile: true, gravity: "centre" }]).jpeg({ quality: 82 }).toBuffer();
}
