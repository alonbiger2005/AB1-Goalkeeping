import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const ALLOWED: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" };
const MAX_BYTES = 10 * 1024 * 1024;

/**
 * Store an uploaded image. Uses Supabase Storage (public bucket) when
 * configured; otherwise writes to /public/uploads in development only.
 */
export async function saveUpload(file: File): Promise<{ url: string; path: string }> {
  const ext = ALLOWED[file.type];
  if (!ext) throw new Error("Only JPEG, PNG, WebP or AVIF images can be uploaded.");
  if (file.size > MAX_BYTES) throw new Error("Images must be 10 MB or smaller.");
  const bytes = Buffer.from(await file.arrayBuffer());
  const name = `media/${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${ext}`;

  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET ?? "media";
  if (base && key) {
    const res = await fetch(`${base.replace(/\/$/, "")}/storage/v1/object/${bucket}/${name}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, apikey: key, "Content-Type": file.type, "x-upsert": "false", "Cache-Control": "31536000" },
      body: bytes,
    });
    if (!res.ok) throw new Error(`Upload failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
    return { url: `${base.replace(/\/$/, "")}/storage/v1/object/public/${bucket}/${name}`, path: name };
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("Media storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, or add images by URL.");
  }
  const dest = path.join(process.cwd(), "public", "uploads", name);
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, bytes);
  return { url: `/uploads/${name}`, path: name };
}
