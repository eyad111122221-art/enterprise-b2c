import { useState, useCallback, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { useToast } from "@/components/ui/Toast";
import { uploadFile, formatFileSize } from "@/lib/fileStorage";
import { UploadCloud, File as FileIcon, X, CheckCircle2, AlertCircle } from "lucide-react";

interface UploadItem {
  id: string;
  file: File;
  status: "uploading" | "done" | "error";
  error?: string;
}

interface FileUploaderProps {
  entityType?: string;
  entityId?: string;
  isPublic?: boolean;
  tags?: string[];
  onUploaded?: () => void;
  accept?: string;
  multiple?: boolean;
}

export default function FileUploader({
  entityType, entityId, isPublic = false, tags = [], onUploaded, accept, multiple = true,
}: FileUploaderProps) {
  const { profile } = useAuth();
  const { t } = useLang();
  const { notify } = useToast();
  const [items, setItems] = useState<UploadItem[]>([]);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const tagsRef = useRef(tags);
  tagsRef.current = tags;

  const handleFiles = useCallback(async (files: FileList) => {
    if (!profile) return;
    const fileArr = Array.from(files);
    const newItems: UploadItem[] = fileArr.map((file) => ({
      id: `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2)}`,
      file,
      status: "uploading" as const,
    }));
    setItems((prev) => [...prev, ...newItems]);

    let successCount = 0;
    await Promise.all(
      fileArr.map(async (file, i) => {
        try {
          const result = await uploadFile(file, profile.id, {
            entityType, entityId, isPublic, tags: tagsRef.current,
          });
          setItems((prev) => prev.map((item) => {
            if (item.id === newItems[i].id) {
              if (result.error) {
                return { ...item, status: "error" as const, error: result.error };
              }
              successCount++;
              return { ...item, status: "done" as const };
            }
            return item;
          }));
        } catch {
          setItems((prev) => prev.map((item) => {
            if (item.id === newItems[i].id) {
              return { ...item, status: "error" as const, error: "Upload failed" };
            }
            return item;
          }));
        }
      })
    );

    if (successCount === fileArr.length) {
      notify(t("infra.fileUploaded"), "success");
    } else if (successCount > 0) {
      notify(`${successCount}/${fileArr.length} ${t("infra.fileUploaded")}`, "info");
    } else {
      notify(t("infra.fileUploadFailed"), "error");
    }
    onUploaded?.();
  }, [profile, entityType, entityId, isPublic, notify, t, onUploaded]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files.length > 0) handleFiles(e.dataTransfer.files);
  }, [handleFiles]);

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="space-y-3">
      <div
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        role="button"
        tabIndex={0}
        className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
          dragging ? "border-primary-400 bg-primary-50" : "border-secondary-200 hover:border-primary-300 hover:bg-secondary-50"
        }`}
      >
        <UploadCloud className={`w-8 h-8 mx-auto mb-2 ${dragging ? "text-primary-500" : "text-secondary-400"}`} />
        <p className="text-sm text-secondary-600">{t("infra.dragDrop")}</p>
        <p className="text-xs text-secondary-400 mt-1">{t("infra.maxFileSize").replace("{{size}}", "50")}</p>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => { if (e.target.files?.length) handleFiles(e.target.files); e.target.value = ""; }}
        />
      </div>

      {items.length > 0 && (
        <div className="space-y-2">
          {items.map((item) => (
            <div key={item.id} className="flex items-center gap-3 p-2.5 bg-secondary-50 rounded-lg">
              <FileIcon className="w-5 h-5 text-secondary-400 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-secondary-900 truncate">{item.file.name}</p>
                <p className="text-xs text-secondary-400">{formatFileSize(item.file.size)}</p>
              </div>
              {item.status === "uploading" && (
                <div className="w-5 h-5 border-2 border-primary-500 border-t-transparent rounded-full animate-spin shrink-0" />
              )}
              {item.status === "done" && <CheckCircle2 className="w-5 h-5 text-success-500 shrink-0" />}
              {item.status === "error" && <AlertCircle className="w-5 h-5 text-error-500 shrink-0" />}
              <button
                onClick={() => removeItem(item.id)}
                className="p-1 hover:bg-secondary-200 rounded shrink-0"
                aria-label="Remove file"
              >
                <X className="w-3.5 h-3.5 text-secondary-400" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
