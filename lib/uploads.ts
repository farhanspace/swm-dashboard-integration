import fs from "fs";
import path from "path";
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { prisma } from "./prisma";
import { ApiError } from "./errors";
import { r2Binding } from "./r2";

const SAFE_NAME = /^[a-zA-Z0-9._-]+$/;

function roots() {
  return [process.cwd(), process.env.LAMBDA_TASK_ROOT, "/var/task"].filter((root): root is string => Boolean(root));
}

function bundledUploadDirs() {
  const found: string[] = [];
  for (const root of roots()) {
    const dir = path.join(root, "storage", "uploads");
    if (fs.existsSync(dir)) found.push(dir);
  }
  return found;
}

function canWrite(dir: string) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const probe = path.join(dir, ".write-probe");
    fs.writeFileSync(probe, "ok");
    fs.unlinkSync(probe);
    return true;
  } catch {
    return false;
  }
}

let writable: string | null = null;

export function writableUploadDir() {
  if (writable && canWrite(writable)) return writable;
  const local = path.join(process.cwd(), "storage", "uploads");
  const temp = path.join("/tmp", "swm-uploads");
  writable = canWrite(local) ? local : canWrite(temp) ? temp : "";
  return writable;
}

type ObjectStore = {
  bucket: string;
  region: string;
  endpoint?: string;
  accessKeyId: string;
  secretAccessKey: string;
};

function objectStore(): ObjectStore | null {
  const accessKeyId = process.env.R2_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY_ID || "";
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY || process.env.S3_SECRET_ACCESS_KEY || "";
  const bucketName = process.env.R2_BUCKET || process.env.S3_BUCKET || "";
  if (!bucketName || !accessKeyId || !secretAccessKey) return null;
  const account = (process.env.R2_ACCOUNT_ID || "").trim();
  const endpoint = account ? `https://${account}.r2.cloudflarestorage.com` : process.env.S3_ENDPOINT || undefined;
  return {
    bucket: bucketName,
    region: process.env.S3_REGION || "auto",
    endpoint,
    accessKeyId,
    secretAccessKey,
  };
}

export function objectStorageConfigured() {
  return r2Binding() !== null || objectStore() !== null;
}

let remote: S3Client | null = null;

function s3() {
  const store = objectStore();
  if (!store) throw new ApiError(503, "STORAGE_UNAVAILABLE");
  if (!remote) {
    remote = new S3Client({
      region: store.region,
      endpoint: store.endpoint,
      forcePathStyle: true,
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
      credentials: {
        accessKeyId: store.accessKeyId,
        secretAccessKey: store.secretAccessKey,
      },
    });
  }
  return remote;
}

function bucket() {
  return objectStore()?.bucket || "";
}

function contentType(name: string) {
  const ext = name.slice(name.lastIndexOf(".")).toLowerCase();
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".pdf") return "application/pdf";
  if (ext === ".svg") return "image/svg+xml";
  return "application/octet-stream";
}

export function findUpload(name: string) {
  if (!SAFE_NAME.test(name)) return null;
  const dirs = [writableUploadDir(), ...bundledUploadDirs()].filter(Boolean);
  for (const dir of dirs) {
    try {
      const full = path.resolve(dir, name);
      if (!full.startsWith(path.resolve(dir))) continue;
      if (fs.existsSync(full)) return full;
    } catch {
      // Workers have no writable disk; files live in R2.
    }
  }
  return null;
}

export async function existsUpload(name: string) {
  if (!SAFE_NAME.test(name)) return false;
  const bound = r2Binding();
  if (bound) {
    if (await bound.head(name)) return true;
  } else if (objectStore()) {
    try {
      await s3().send(new HeadObjectCommand({ Bucket: bucket(), Key: name }));
      return true;
    } catch {
      // Seed sheets stay on disk when object storage has no copy.
    }
  }
  return Boolean(findUpload(name));
}

export async function readUpload(name: string) {
  if (!SAFE_NAME.test(name)) return null;
  const bound = r2Binding();
  if (bound) {
    const object = await bound.get(name);
    if (object) return Buffer.from(await object.arrayBuffer());
  } else if (objectStore()) {
    try {
      const result = await s3().send(new GetObjectCommand({ Bucket: bucket(), Key: name }));
      if (result.Body) return Buffer.from(await result.Body.transformToByteArray());
    } catch {
      // Fall through to a bundled seed file.
    }
  }
  const full = findUpload(name);
  if (!full) return null;
  return fs.readFileSync(full);
}

export async function writeUpload(name: string, bytes: Buffer, ownerId: string) {
  if (!SAFE_NAME.test(name)) throw new ApiError(400, "VALIDATION");
  const bound = r2Binding();
  if (bound) {
    await bound.put(name, bytes, { httpMetadata: { contentType: contentType(name) } });
  } else if (objectStore()) {
    await s3().send(new PutObjectCommand({ Bucket: bucket(), Key: name, Body: bytes, ContentType: contentType(name) }));
  } else if (process.env.NODE_ENV === "production") {
    throw new ApiError(503, "STORAGE_UNAVAILABLE");
  } else {
    const dir = writableUploadDir();
    if (!dir) throw new ApiError(503, "STORAGE_UNAVAILABLE");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, name), bytes);
  }
  await prisma.storedFile.upsert({
    where: { name },
    create: { name, ownerId },
    update: { ownerId },
  });
}

export async function removeUpload(name: string) {
  if (!SAFE_NAME.test(name)) return;
  const bound = r2Binding();
  if (bound) {
    await bound.delete(name).catch(() => undefined);
  } else if (objectStore()) {
    await s3().send(new DeleteObjectCommand({ Bucket: bucket(), Key: name })).catch(() => undefined);
  }
  const full = findUpload(name);
  if (full) fs.rmSync(full, { force: true });
  await prisma.storedFile.deleteMany({ where: { name } });
}
