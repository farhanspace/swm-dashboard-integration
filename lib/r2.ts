import { getCloudflareContext } from "@opennextjs/cloudflare";

export type PhotoBucket = {
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer>; text(): Promise<string> } | null>;
  put(key: string, value: Buffer | string, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  delete(key: string): Promise<void>;
  head(key: string): Promise<unknown | null>;
};

export function r2Binding() {
  try {
    return (getCloudflareContext().env as { PHOTOS?: PhotoBucket }).PHOTOS ?? null;
  } catch {
    return null;
  }
}
