import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { useToast } from "@/components/ui/Toast";
import type { FileRecord, FileCategory } from "@/lib/types";
import { deleteFile, formatFileSize } from "@/lib/fileStorage";
import FileUploader from "@/components/ui/FileUploader";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Select } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { FileText, Trash2, Upload } from "lucide-react";

const CATEGORIES: FileCategory[] = ["document", "image", "video", "audio", "archive", "other"];

const categoryTone: Record<FileCategory, "neutral" | "primary" | "success" | "warning" | "error" | "accent"> = {
  document: "primary",
  image: "accent",
  video: "warning",
  audio: "success",
  archive: "neutral",
  other: "neutral",
};

export default function FilesAdminPage() {
  const { profile } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();
  const [rows, setRows] = useState<FileRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<"all" | FileCategory>("all");
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [showUpload, setShowUpload] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FileRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  if (profile && profile.role !== "admin" && profile.role !== "super_admin") {
    return <ErrorState message={t("common.accessDenied")} />;
  }

  const fmtDate = (d: string) =>
    new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(d));

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    let q = supabase
      .from("files")
      .select("*, owner:profiles!owner_id(id, full_name, email)")
      .order("created_at", { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1);
    if (categoryFilter !== "all") q = q.eq("category", categoryFilter);
    const { data, error: err } = await q;
    if (err) {
      setError(err.message);
      setRows([]);
    } else {
      setRows((data as FileRecord[]) ?? []);
    }
    setLoading(false);
  }, [categoryFilter, page]);

  useEffect(() => {
    load();
  }, [load]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const { error: err } = await deleteFile(deleteTarget.id, deleteTarget.storage_path);
    if (err) {
      notify(err, "error");
    } else {
      notify(t("infra.fileDeleted"), "success");
      setRows((prev) => prev.filter((f) => f.id !== deleteTarget.id));
    }
    setDeleting(false);
    setDeleteTarget(null);
  };

  return (
    <div>
      <PageHeader
        title={t("infra.fileManagement")}
        description={t("infra.mediaLibrary")}
        action={
          <button
            onClick={() => setShowUpload((s) => !s)}
            className="inline-flex items-center gap-2 h-10 px-4 text-sm rounded-lg bg-primary-600 text-white hover:bg-primary-700 transition-colors"
          >
            <Upload className="w-4 h-4" /> {t("infra.uploadFile")}
          </button>
        }
      />

      {showUpload && (
        <div className="bg-white rounded-xl border border-secondary-200 p-4 mb-4">
          <FileUploader onUploaded={load} />
        </div>
      )}

      <div className="flex gap-3 mb-4">
        <div className="w-48">
          <Select
            value={categoryFilter}
            onChange={(e) => { setCategoryFilter(e.target.value as "all" | FileCategory); setPage(1); }}
            options={[
              { value: "all", label: t("common.all") },
              ...CATEGORIES.map((c) => ({ value: c, label: t(`infra.fileCategory${c.charAt(0).toUpperCase() + c.slice(1)}`) })),
            ]}
          />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? (
          <div className="p-4"><TableSkeleton cols={6} /></div>
        ) : error ? (
          <ErrorState message={error} />
        ) : rows.length === 0 ? (
          <EmptyState title={t("infra.noFiles")} />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.fileName")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.fileCategory")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.fileType")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.fileSize")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.fileOwner")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("common.status")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.fileUploadedAt")}</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((f) => (
                  <tr key={f.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <FileText className="w-4 h-4 text-secondary-400 shrink-0" />
                        <span className="font-600 text-secondary-900 truncate max-w-[200px]">{f.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={categoryTone[f.category]}>
                        {t(`infra.fileCategory${f.category.charAt(0).toUpperCase() + f.category.slice(1)}`)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-secondary-500 font-mono text-xs truncate max-w-[160px]">{f.mime_type}</td>
                    <td className="px-4 py-3 text-secondary-600 whitespace-nowrap">{formatFileSize(f.size_bytes)}</td>
                    <td className="px-4 py-3 text-secondary-600 truncate max-w-[160px]">
                      {f.owner?.full_name ?? f.owner?.email ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      {f.is_public ? (
                        <Badge tone="success">{t("infra.filePublic")}</Badge>
                      ) : (
                        <Badge tone="neutral">{t("infra.filePrivate")}</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-secondary-400 text-xs whitespace-nowrap">{fmtDate(f.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => setDeleteTarget(f)}
                        className="p-1.5 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50"
                        title={t("infra.deleteFile")}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {rows.length > 0 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-secondary-100">
            <p className="text-sm text-secondary-500">
              {t("common.page")} {page}
            </p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                {t("common.previous")}
              </Button>
              <Button variant="outline" size="sm" disabled={rows.length < pageSize} onClick={() => setPage(p => p + 1)}>
                {t("common.next")}
              </Button>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        title={t("infra.deleteFile")}
        message={t("infra.confirmDeleteFile")}
        confirmLabel={t("common.delete")}
        destructive
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
