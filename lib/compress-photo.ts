import sharp from "sharp";
import { ApiError } from "./errors";

const MAX_EDGE = 1600;
const QUALITY = 80;

export async function compressPhoto(input: Buffer) {
  let jpeg: Buffer;
  let edge = 0;
  try {
    const options = { failOn: "none" as const, animated: false, limitInputPixels: 80_000_000 };
    const meta = await sharp(input, options).metadata();
    edge = Math.max(meta.width || 0, meta.height || 0);
    jpeg = await sharp(input, options)
      .rotate()
      .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: QUALITY, mozjpeg: true })
      .toBuffer();
  } catch {
    throw new ApiError(400, "FILE_TYPE");
  }
  const sourceIsJpeg = input.length > 3 && input[0] === 0xff && input[1] === 0xd8 && input[2] === 0xff;
  if (sourceIsJpeg && edge > 0 && edge <= MAX_EDGE && input.length <= jpeg.length) return input;
  return jpeg;
}
