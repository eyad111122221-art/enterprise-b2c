import { supabase } from "@/lib/supabase";
import type { FileRecord, FileCategory } from "@/lib/types";

const BUCKET = "uploads";

function categorizeMimeType(mime: string): FileCategory {
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  if (mime.includes("zip") || mime.includes("rar") || mime.includes("7z") || mime.includes("tar")) return "archive";
  if (mime.startsWith("text/") || mime.includes("pdf") || mime.includes("document") || mime.includes("sheet") || mime.includes("presentation") || mime.includes("word")) return "document";
  return "other";
}

export async function uploadFile(
  file: File,
  ownerId: string,
  options: {
    entityType?: string;
    entityId?: string;
    isPublic?: boolean;
    tags?: string[];
  } = {},
): Promise<{ file?: FileRecord; error?: string }> {
  const ext = file.name.split(".").pop() ?? "bin";
  const filePath = `${options.entityType ?? "general"}/${ownerId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(filePath, file, { cacheControl: "3600", upsert: false });

  if (uploadError) {
    return { error: uploadError.message };
  }

  const category = categorizeMimeType(file.type);
  const { data, error: dbError } = await supabase
    .from("files")
    .insert({
      owner_id: ownerId,
      name: file.name,
      storage_path: filePath,
      mime_type: file.type || "application/octet-stream",
      size_bytes: file.size,
      category,
      entity_type: options.entityType ?? null,
      entity_id: options.entityId ?? null,
      is_public: options.isPublic ?? false,
      tags: options.tags ?? [],
    })
    .select("*")
    .maybeSingle();

  if (dbError) return { error: dbError.message };
  return { file: data as FileRecord };
}

export async function getFiles(options: {
  ownerId?: string;
  category?: FileCategory;
  entityType?: string;
  entityId?: string;
  limit?: number;
} = {}): Promise<FileRecord[]> {
  let query = supabase.from("files").select("*, owner:profiles!owner_id(id, full_name, email)").order("created_at", { ascending: false });
  if (options.ownerId) query = query.eq("owner_id", options.ownerId);
  if (options.category) query = query.eq("category", options.category);
  if (options.entityType) query = query.eq("entity_type", options.entityType);
  if (options.entityId) query = query.eq("entity_id", options.entityId);
  if (options.limit) query = query.limit(options.limit);
  const { data, error } = await query;
  if (error) return [];
  return (data as FileRecord[]) ?? [];
}

export async function deleteFile(fileId: string, storagePath: string): Promise<{ error?: string }> {
  const { error: storageError } = await supabase.storage.from(BUCKET).remove([storagePath]);
  if (storageError) return { error: storageError.message };
  const { error: dbError } = await supabase.from("files").delete().eq("id", fileId);
  if (dbError) return { error: dbError.message };
  return {};
}

export async function getFileUrl(storagePath: string, isPublic: boolean = false): Promise<string | null> {
  if (isPublic) {
    const { data } = supabase.storage.from(BUCKET).getPublicUrl(storagePath);
    return data.publicUrl;
  }
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(storagePath, 3600);
  if (error) return null;
  return data.signedUrl;
}

export async function updateFileTags(fileId: string, tags: string[]): Promise<void> {
  await supabase.from("files").update({ tags, updated_at: new Date().toISOString() }).eq("id", fileId);
}

export function formatFileSize(bytes: number): string {
  if (bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}
