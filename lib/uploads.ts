import fs from "fs";
import os from "os";
import path from "path";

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

export function removeUpload(name: string) {
  const full = findUpload(name);
  if (!full) return;
  fs.rmSync(full, { force: true });
}
