import { supabase } from "@/lib/supabase";
import type { InvoiceDocument, InvoiceDocType } from "@/lib/types";
import { logActivity } from "@/lib/activityFeed";

export interface InvoiceData {
  invoiceNumber: string;
  invoiceType: InvoiceDocType;
  entityId: string;
  entityType: string;
  items: Array<{
    name: string;
    quantity: number;
    unitPrice: number;
    total: number;
  }>;
  subtotal: number;
  discount: number;
  tax: number;
  shipping: number;
  total: number;
  currency: string;
  customerName: string;
  customerEmail: string;
  issueDate: string;
  dueDate: string;
}

export function generateInvoiceHTML(data: InvoiceData): string {
  const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
  const rows = data.items
    .map(
      (item) => `<tr><td style="padding:8px;border-bottom:1px solid #eee">${esc(item.name)}</td><td style="padding:8px;border-bottom:1px solid #eee;text-align:center">${item.quantity}</td><td style="padding:8px;border-bottom:1px solid #eee;text-align:right">${item.unitPrice.toFixed(2)}</td><td style="padding:8px;border-bottom:1px solid #eee;text-align:right">${item.total.toFixed(2)}</td></tr>`,
    )
    .join("");

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  body { font-family: 'Segoe UI', Arial, sans-serif; margin: 40px; color: #1e293b; }
  .header { display: flex; justify-content: space-between; margin-bottom: 30px; }
  .logo { font-size: 24px; font-weight: 700; color: #0f766e; }
  .invoice-meta { text-align: right; font-size: 14px; color: #64748b; }
  .invoice-number { font-size: 20px; font-weight: 700; }
  .customer { margin-bottom: 20px; padding: 16px; background: #f8fafc; border-radius: 8px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
  th { padding: 10px; background: #0f766e; color: white; text-align: left; font-size: 13px; }
  .totals { margin-left: auto; width: 300px; }
  .totals-row { display: flex; justify-content: space-between; padding: 8px 0; }
  .grand-total { font-weight: 700; font-size: 18px; border-top: 2px solid #0f766e; margin-top: 8px; padding-top: 12px; }
  .footer { margin-top: 40px; font-size: 12px; color: #94a3b8; text-align: center; }
</style></head><body>
  <div class="header">
    <div class="logo">Easy Shopping EG</div>
    <div class="invoice-meta">
      <div class="invoice-number">${esc(data.invoiceNumber)}</div>
      <div>Issued: ${esc(data.issueDate)}</div>
      <div>Due: ${esc(data.dueDate)}</div>
    </div>
  </div>
  <div class="customer">
    <strong>Bill To:</strong> ${esc(data.customerName)}<br/>
    ${esc(data.customerEmail)}
  </div>
  <table>
    <thead><tr><th>Item</th><th style="text-align:center">Qty</th><th style="text-align:right">Unit Price</th><th style="text-align:right">Total</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="totals">
    <div class="totals-row"><span>Subtotal</span><span>${esc(data.currency)} ${data.subtotal.toFixed(2)}</span></div>
    ${data.discount > 0 ? `<div class="totals-row"><span>Discount</span><span>-${esc(data.currency)} ${data.discount.toFixed(2)}</span></div>` : ""}
    <div class="totals-row"><span>Tax</span><span>${esc(data.currency)} ${data.tax.toFixed(2)}</span></div>
    <div class="totals-row"><span>Shipping</span><span>${esc(data.currency)} ${data.shipping.toFixed(2)}</span></div>
    <div class="totals-row grand-total"><span>Total</span><span>${esc(data.currency)} ${data.total.toFixed(2)}</span></div>
  </div>
  <div class="footer">This is a computer-generated invoice. Easy Shopping EG</div>
</body></html>`;
}

export async function generateInvoiceDocument(
  data: InvoiceData,
  generatedBy: string,
): Promise<{ doc?: InvoiceDocument; error?: string }> {
  const html = generateInvoiceHTML(data);
  const storagePath = `invoices/${data.entityType}/${data.entityId}/${data.invoiceNumber}.html`;

  const { error: uploadError } = await supabase.storage
    .from("uploads")
    .upload(storagePath, new Blob([html], { type: "text/html" }), {
      contentType: "text/html",
      upsert: true,
    });

  if (uploadError) {
    return { error: uploadError.message };
  }

  const { data: urlData } = supabase.storage.from("uploads").getPublicUrl(storagePath);
  const fileUrl = urlData.publicUrl;

  const { data: doc, error: dbError } = await supabase
    .from("invoice_documents")
    .insert({
      invoice_type: data.invoiceType,
      invoice_number: data.invoiceNumber,
      entity_id: data.entityId,
      entity_type: data.entityType,
      storage_path: storagePath,
      file_url: fileUrl,
      status: "generated",
      metadata: { ...data, html_length: html.length },
      generated_by: generatedBy,
    })
    .select("*")
    .maybeSingle();

  if (dbError) return { error: dbError.message };

  await logActivity("invoice.generated", `Invoice ${data.invoiceNumber} generated for ${data.entityType} ${data.entityId}`, {
    entityType: data.entityType,
    entityId: data.entityId,
    metadata: { invoiceNumber: data.invoiceNumber, total: data.total },
  });

  return { doc: doc as InvoiceDocument };
}

export async function getInvoiceDocuments(limit: number = 50): Promise<InvoiceDocument[]> {
  const { data, error } = await supabase
    .from("invoice_documents")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) return [];
  return data as InvoiceDocument[];
}
