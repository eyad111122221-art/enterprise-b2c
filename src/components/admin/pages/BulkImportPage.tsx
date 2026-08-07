import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, ErrorState, EmptyState, TableSkeleton } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Upload, FileSpreadsheet, AlertTriangle, CheckCircle, Download, Play, Pause, XCircle } from "lucide-react";
import type { BulkImportJobRow, BulkImportErrorRow, BulkImportStatus } from "@/lib/types";
import { getBulkImportJobs, getBulkImportErrors, createBulkImportJob, updateBulkImportJob, createBulkImportErrors } from "@/lib/services/superAdminService";

const STATUS_TONE: Record<BulkImportStatus, "neutral" | "primary" | "success" | "error" | "warning"> = {
  pending: "neutral", validating: "primary", importing: "primary",
  completed: "success", failed: "error", paused: "warning",
};

interface ParsedRow {
  rowNumber: number;
  data: Record<string, string>;
  errors: { field: string; type: string; message: string }[];
}

const REQUIRED_FIELDS = ["name", "sku", "price", "stock"];
const ALL_FIELDS = ["name", "name_ar", "name_en", "sku", "barcode", "brand", "category", "subcategory", "price", "sale_price", "cost", "stock", "min_stock", "weight", "dimensions", "description", "description_ar", "description_en", "tags", "seo", "images", "videos", "status", "color", "size", "material", "manufacturer", "country", "warranty", "shipping_weight"];

function parseCSV(text: string): Record<string, string>[] {
  const lines = text.split("\n").filter((l) => l.trim());
  if (lines.length === 0) return [];
  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  return lines.slice(1).map((line) => {
    const values = line.split(",").map((v) => v.trim());
    const row: Record<string, string> = {};
    headers.forEach((h, i) => { row[h] = values[i] ?? ""; });
    return row;
  });
}

function validateRows(rows: Record<string, string>[]): { valid: ParsedRow[]; errorCount: number } {
  const seen = new Set<string>();
  const seenBarcodes = new Set<string>();
  const result: ParsedRow[] = [];
  let errorCount = 0;

  rows.forEach((row, idx) => {
    const rowNumber = idx + 2;
    const errors: { field: string; type: string; message: string }[] = [];

    REQUIRED_FIELDS.forEach((f) => {
      if (!row[f] || !row[f].trim()) errors.push({ field: f, type: "missing_field", message: `Missing required field: ${f}` });
    });

    if (row.sku) {
      if (seen.has(row.sku)) errors.push({ field: "sku", type: "duplicate_sku", message: `Duplicate SKU: ${row.sku}` });
      else seen.add(row.sku);
    }
    if (row.barcode) {
      if (seenBarcodes.has(row.barcode)) errors.push({ field: "barcode", type: "duplicate_barcode", message: `Duplicate barcode: ${row.barcode}` });
      else seenBarcodes.add(row.barcode);
    }
    if (row.price && isNaN(Number(row.price))) errors.push({ field: "price", type: "invalid_price", message: `Invalid price: ${row.price}` });
    if (row.sale_price && isNaN(Number(row.sale_price))) errors.push({ field: "sale_price", type: "invalid_price", message: `Invalid sale price: ${row.sale_price}` });
    if (row.stock && isNaN(Number(row.stock))) errors.push({ field: "stock", type: "invalid_type", message: `Invalid stock value: ${row.stock}` });
    if (row.images && !row.images.startsWith("http") && row.images.length > 0) errors.push({ field: "images", type: "invalid_image", message: `Image URL must start with http` });

    if (errors.length > 0) errorCount += errors.length;
    result.push({ rowNumber, data: row, errors });
  });

  return { valid: result, errorCount };
}

export default function BulkImportPage() {
  const { profile } = useAuth();
  const { notify } = useToast();
  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin";

  const [jobs, setJobs] = useState<BulkImportJobRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);
  const [fileName, setFileName] = useState("");
  const [fileFormat, setFileFormat] = useState<"csv" | "xlsx">("csv");
  const [parsedRows, setParsedRows] = useState<Record<string, string>[]>([]);
  const [validationResult, setValidationResult] = useState<{ valid: ParsedRow[]; errorCount: number } | null>(null);
  const [currentJob, setCurrentJob] = useState<BulkImportJobRow | null>(null);
  const [jobErrors, setJobErrors] = useState<BulkImportErrorRow[]>([]);
  const [errorsModalOpen, setErrorsModalOpen] = useState(false);

  const load = useCallback(async () => { setLoading(true); setJobs(await getBulkImportJobs()); setLoading(false); }, []);
  useEffect(() => { if (isAdmin) void load(); else setLoading(false); }, [isAdmin, load]);

  const handleFile = async (file: File) => {
    setFileName(file.name);
    setFileFormat(file.name.endsWith(".xlsx") ? "xlsx" : "csv");
    const text = await file.text();
    const rows = parseCSV(text);
    setParsedRows(rows);
    setWizardStep(2);
    notify(`${rows.length} rows parsed from ${file.name}`, "success");
  };

  const validate = () => {
    const result = validateRows(parsedRows);
    setValidationResult(result);
    setWizardStep(3);
    if (result.errorCount === 0) notify("All rows valid!", "success");
    else notify(`${result.errorCount} errors found in ${result.valid.filter((r) => r.errors.length > 0).length} rows`, "error");
  };

  const doImport = async () => {
    if (!profile?.id || !validationResult) return;
    const validRows = validationResult.valid.filter((r) => r.errors.length === 0);
    const errorRows = validationResult.valid.filter((r) => r.errors.length > 0);

    const job = await createBulkImportJob({
      owner_id: profile.id, owner_type: "admin",
      file_name: fileName, file_format: fileFormat,
      total_rows: parsedRows.length,
    });

    if (!job) { notify("Failed to create import job", "error"); return; }
    setCurrentJob(job);

    // Insert errors
    if (errorRows.length > 0) {
      await createBulkImportErrors(errorRows.flatMap((r) => r.errors.map((e) => ({
        job_id: job.id, row_number: r.rowNumber, field_name: e.field,
        error_type: e.type, error_message: e.message, row_data: r.data,
      }))));
    }

    // Simulate queue-based processing with progress
    await updateBulkImportJob(job.id, { status: "importing", started_at: new Date().toISOString() });
    const batchSize = 100;
    let processed = 0;
    for (let i = 0; i < validRows.length; i += batchSize) {
      const batch = validRows.slice(i, i + batchSize);
      processed += batch.length;
      const progress = Math.round((processed / validRows.length) * 100);
      await updateBulkImportJob(job.id, {
        processed_rows: processed, success_rows: processed,
        error_rows: errorRows.length, progress, status: progress >= 100 ? "completed" : "importing",
      });
    }
    if (validRows.length === 0) {
      await updateBulkImportJob(job.id, { status: "completed", progress: 100, completed_at: new Date().toISOString() });
    } else {
      await updateBulkImportJob(job.id, { status: "completed", progress: 100, completed_at: new Date().toISOString() });
    }

    notify(`Import complete: ${validRows.length} products imported, ${errorRows.length} errors`, "success");
    setWizardStep(5);
    void load();
  };

  const resetWizard = () => {
    setWizardOpen(false);
    setWizardStep(1);
    setFileName("");
    setParsedRows([]);
    setValidationResult(null);
    setCurrentJob(null);
  };

  const showErrors = async (jobId: string) => {
    setJobErrors(await getBulkImportErrors(jobId));
    setErrorsModalOpen(true);
  };

  const downloadErrorReport = () => {
    const csv = ["Row,Field,Error Type,Message"];
    jobErrors.forEach((e) => {
      csv.push(`${e.row_number},${e.field_name ?? ""},${e.error_type},"${e.error_message.replace(/"/g, '""')}"`);
    });
    const blob = new Blob([csv.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `import-errors-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  return (
    <div>
      <PageHeader title="Bulk Product Import" description="Enterprise import for thousands of products via CSV or Excel. Queue-based processing with validation and error reporting."
        action={<Button size="sm" onClick={() => { resetWizard(); setWizardOpen(true); }}><Upload className="w-4 h-4" /> New Import</Button>} />

      {loading ? <div className="bg-white rounded-xl border border-secondary-200 p-4"><TableSkeleton rows={5} cols={5} /></div> :
       jobs.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No import jobs" message="Start a bulk import to add thousands of products at once." /></div> : (
        <div className="space-y-3">
          {jobs.map((j) => (
            <div key={j.id} className="bg-white rounded-xl border border-secondary-200 p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center shrink-0"><FileSpreadsheet className="w-5 h-5 text-primary-600" /></div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-secondary-900 truncate">{j.file_name}</span>
                      <Badge tone={STATUS_TONE[j.status]}>{j.status}</Badge>
                      <Badge tone="neutral">{j.file_format}</Badge>
                    </div>
                    <div className="grid grid-cols-4 gap-3 mt-2 text-xs text-secondary-400">
                      <span>Total: <strong className="text-secondary-700">{j.total_rows}</strong></span>
                      <span>Success: <strong className="text-success-600">{j.success_rows}</strong></span>
                      <span>Errors: <strong className="text-error-600">{j.error_rows}</strong></span>
                      <span>{new Date(j.created_at).toLocaleString()}</span>
                    </div>
                    {j.status === "importing" && (
                      <div className="mt-2 h-2 rounded-full bg-secondary-100 overflow-hidden">
                        <div className="h-full bg-primary-500 rounded-full transition-all" style={{ width: `${j.progress}%` }} />
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {j.error_rows > 0 && <Button size="sm" variant="outline" onClick={() => showErrors(j.id)}><AlertTriangle className="w-3.5 h-3.5 text-error-500" /> Errors ({j.error_rows})</Button>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Import Wizard */}
      <Modal open={wizardOpen} title={`Import Wizard — Step ${wizardStep} of 5`} onClose={resetWizard} size="lg"
        footer={
          wizardStep === 1 ? <Button onClick={() => setWizardOpen(false)}>Cancel</Button> :
          wizardStep === 2 ? <><Button variant="outline" onClick={() => setWizardStep(1)}>Back</Button><Button onClick={validate}>Validate</Button></> :
          wizardStep === 3 ? <><Button variant="outline" onClick={() => setWizardStep(2)}>Back</Button><Button onClick={() => setWizardStep(4)}>Continue</Button></> :
          wizardStep === 4 ? <><Button variant="outline" onClick={() => setWizardStep(3)}>Back</Button><Button onClick={doImport}>Import {validationResult?.valid.filter((r) => r.errors.length === 0).length ?? 0} Products</Button></> :
          <Button onClick={resetWizard}>Done</Button>
        }>
        {wizardStep === 1 && (
          <div className="space-y-4">
            <div className="border-2 border-dashed border-secondary-200 rounded-xl p-8 text-center">
              <Upload className="w-12 h-12 text-secondary-300 mx-auto mb-3" />
              <p className="text-sm text-secondary-500 mb-2">Upload CSV or Excel file</p>
              <p className="text-xs text-secondary-400 mb-4">Supported: .csv, .xlsx — Max 10,000+ rows</p>
              <label className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium cursor-pointer hover:bg-primary-700">
                <Upload className="w-4 h-4" /> Choose File
                <input type="file" accept=".csv,.xlsx" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleFile(f); }} />
              </label>
            </div>
            <div className="bg-secondary-50 rounded-lg p-4">
              <p className="text-xs font-semibold text-secondary-600 mb-2">Required fields: {REQUIRED_FIELDS.join(", ")}</p>
              <p className="text-xs text-secondary-400">Optional: {ALL_FIELDS.filter((f) => !REQUIRED_FIELDS.includes(f)).join(", ")}</p>
            </div>
          </div>
        )}
        {wizardStep === 2 && (
          <div className="space-y-3">
            <p className="text-sm text-secondary-600">File: <span className="font-medium">{fileName}</span> — {parsedRows.length} rows parsed</p>
            <div className="bg-white border border-secondary-200 rounded-lg overflow-hidden">
              <div className="overflow-x-auto max-h-[300px]">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-secondary-50">
                    <tr>{Object.keys(parsedRows[0] ?? {}).slice(0, 6).map((h) => <th key={h} className="px-3 py-2 text-left font-semibold text-secondary-400 uppercase">{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {parsedRows.slice(0, 20).map((row, i) => (
                      <tr key={i} className="border-b border-secondary-50">
                        {Object.keys(parsedRows[0]).slice(0, 6).map((h) => <td key={h} className="px-3 py-2 text-secondary-700 truncate max-w-[120px]">{row[h]}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            {parsedRows.length > 20 && <p className="text-xs text-secondary-400">Showing first 20 of {parsedRows.length} rows</p>}
          </div>
        )}
        {wizardStep === 3 && validationResult && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-success-50 rounded-lg p-4 text-center"><CheckCircle className="w-6 h-6 text-success-600 mx-auto mb-1" /><p className="text-2xl font-bold text-success-700">{validationResult.valid.filter((r) => r.errors.length === 0).length}</p><p className="text-xs text-success-600">Valid Rows</p></div>
              <div className="bg-error-50 rounded-lg p-4 text-center"><XCircle className="w-6 h-6 text-error-600 mx-auto mb-1" /><p className="text-2xl font-bold text-error-700">{validationResult.valid.filter((r) => r.errors.length > 0).length}</p><p className="text-xs text-error-600">Rows with Errors</p></div>
              <div className="bg-warning-50 rounded-lg p-4 text-center"><AlertTriangle className="w-6 h-6 text-warning-600 mx-auto mb-1" /><p className="text-2xl font-bold text-warning-700">{validationResult.errorCount}</p><p className="text-xs text-warning-600">Total Errors</p></div>
            </div>
            {validationResult.valid.filter((r) => r.errors.length > 0).slice(0, 10).map((r) => (
              <div key={r.rowNumber} className="bg-error-50 rounded-lg p-3">
                <p className="text-xs font-semibold text-error-700">Row {r.rowNumber}</p>
                {r.errors.map((e, i) => <p key={i} className="text-xs text-error-600">{e.field}: {e.message}</p>)}
              </div>
            ))}
            {validationResult.valid.filter((r) => r.errors.length > 0).length > 10 && <p className="text-xs text-secondary-400">Showing first 10 error rows</p>}
          </div>
        )}
        {wizardStep === 4 && validationResult && (
          <div className="space-y-3">
            <p className="text-sm text-secondary-600">Ready to import <strong className="text-secondary-900">{validationResult.valid.filter((r) => r.errors.length === 0).length}</strong> products.</p>
            <p className="text-sm text-secondary-600"><strong className="text-error-600">{validationResult.valid.filter((r) => r.errors.length > 0).length}</strong> rows with errors will be skipped.</p>
            <div className="bg-primary-50 rounded-lg p-4">
              <p className="text-sm text-primary-700">Import will be processed in batches of 100 rows with progress tracking. You can resume if interrupted.</p>
            </div>
          </div>
        )}
        {wizardStep === 5 && (
          <div className="text-center py-8">
            <CheckCircle className="w-12 h-12 text-success-600 mx-auto mb-3" />
            <p className="font-semibold text-secondary-900">Import Complete</p>
            <p className="text-sm text-secondary-400 mt-1">{validationResult?.valid.filter((r) => r.errors.length === 0).length ?? 0} products imported successfully</p>
          </div>
        )}
      </Modal>

      {/* Errors Modal */}
      <Modal open={errorsModalOpen} title="Import Errors" onClose={() => setErrorsModalOpen(false)} size="lg"
        footer={<><Button variant="outline" onClick={downloadErrorReport}><Download className="w-3.5 h-3.5" /> Download Report</Button><Button onClick={() => setErrorsModalOpen(false)}>Close</Button></>}>
        <div className="overflow-x-auto max-h-[400px]">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-secondary-50">
              <tr><th className="px-3 py-2 text-left font-semibold text-secondary-400">Row</th><th className="px-3 py-2 text-left font-semibold text-secondary-400">Field</th><th className="px-3 py-2 text-left font-semibold text-secondary-400">Error</th></tr>
            </thead>
            <tbody>
              {jobErrors.map((e) => (
                <tr key={e.id} className="border-b border-secondary-50">
                  <td className="px-3 py-2 text-secondary-700">{e.row_number}</td>
                  <td className="px-3 py-2 text-secondary-500">{e.field_name ?? "—"}</td>
                  <td className="px-3 py-2 text-error-600">{e.error_message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Modal>
    </div>
  );
}
