import { ApiError } from "./errors";

const MAX_EDGE = 1600;
const QUALITY = 80;

function isJpeg(input: Buffer) {
  return input.length > 3 && input[0] === 0xff && input[1] === 0xd8 && input[2] === 0xff;
}

export async function compressPhoto(input: Buffer) {
  let jpeg: Buffer;
  let edge = 0;
  try {
    const sharp = (await import("sharp")).default;
    const options = { failOn: "none" as const, animated: false, limitInputPixels: 80_000_000 };
    const meta = await sharp(input, options).metadata();
    edge = Math.max(meta.width || 0, meta.height || 0);
    jpeg = await sharp(input, options)
      .rotate()
      .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: QUALITY, mozjpeg: true })
      .toBuffer();
  } catch {
    // Cloudflare Workers cannot load the native sharp binary. The browser already shrinks photos.
    if (isJpeg(input)) return input;
    throw new ApiError(400, "FILE_TYPE");
  }
  if (isJpeg(input) && edge > 0 && edge <= MAX_EDGE && input.length <= jpeg.length) return input;
  return jpeg;
}
