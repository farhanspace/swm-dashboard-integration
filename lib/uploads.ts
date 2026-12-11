import fs from "fs";
import os from "os";
import path from "path";
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { prisma } from "./prisma";
import { ApiError } from "./errors";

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
  const temp = path.join(os.tmpdir(), "swm-uploads");
  writable = canWrite(local) ? local : temp;
  fs.mkdirSync(writable, { recursive: true });
  return writable;
}

export function objectStorageConfigured() {
  return Boolean(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY);
}

let remote: S3Client | null = null;

function s3() {
  if (!remote) {
    remote = new S3Client({
      region: process.env.S3_REGION || "auto",
      endpoint: process.env.S3_ENDPOINT || undefined,
      forcePathStyle: true,
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID || "",
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || "",
      },
    });
  }
  return remote;
}

function bucket() {
  return process.env.S3_BUCKET || "";
}

export function findUpload(name: string) {
  if (!SAFE_NAME.test(name)) return null;
  const dirs = [writableUploadDir(), ...bundledUploadDirs()];
  for (const dir of dirs) {
    const full = path.resolve(dir, name);
    if (!full.startsWith(path.resolve(dir))) continue;
    if (fs.existsSync(full)) return full;
  }
  return null;
}

export async function existsUpload(name: string) {
  if (!SAFE_NAME.test(name)) return false;
  if (objectStorageConfigured()) {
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
  if (objectStorageConfigured()) {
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
  if (objectStorageConfigured()) {
    await s3().send(new PutObjectCommand({ Bucket: bucket(), Key: name, Body: bytes }));
  } else if (process.env.NODE_ENV === "production") {
    throw new ApiError(503, "STORAGE_UNAVAILABLE");
  } else {
    const dir = writableUploadDir();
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
  if (objectStorageConfigured()) {
    await s3().send(new DeleteObjectCommand({ Bucket: bucket(), Key: name })).catch(() => undefined);
  }
  const full = findUpload(name);
  if (full) fs.rmSync(full, { force: true });
  await prisma.storedFile.deleteMany({ where: { name } });
}
