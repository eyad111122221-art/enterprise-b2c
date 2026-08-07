import { supabase } from "@/lib/supabase";
import type {
  ERPWarehouseRow, ERPStockLevelRow, ERPStockTransferRow, ERPStockAdjustmentRow,
  ERPStockMovementRow, ERPSupplierRow, ERPPurchaseRequestRow, ERPPurchaseOrderRow,
  ERPPurchaseOrderItemRow, ERPGoodsReceiptRow, ERPSupplierInvoiceRow, ERPSupplierPaymentRow,
  ERPBOMRow, ERPBOMItemRow, ERPWorkCenterRow, ERPRoutingRow, ERPProductionOrderRow,
  ERPWorkOrderRow, ERPInspectionPlanRow, ERPInspectionRow, ERPDefectRow,
  ERPCostCenterRow, ERPJournalEntryRow, ERPJournalLineRow,
} from "@/lib/types";

// ---- Warehouses ----

export async function getWarehouses(): Promise<ERPWarehouseRow[]> {
  const { data } = await supabase.from("erp_warehouses").select("*").eq("is_active", true).order("name");
  return (data as ERPWarehouseRow[]) ?? [];
}

export async function createWarehouse(payload: Partial<ERPWarehouseRow>): Promise<ERPWarehouseRow | null> {
  const { data } = await supabase.from("erp_warehouses").insert(payload).select("*").maybeSingle();
  return (data as ERPWarehouseRow) ?? null;
}

export async function updateWarehouse(id: string, payload: Partial<ERPWarehouseRow>): Promise<void> {
  await supabase.from("erp_warehouses").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

export async function deleteWarehouse(id: string): Promise<void> {
  await supabase.from("erp_warehouses").delete().eq("id", id);
}

// ---- Stock Levels ----

export async function getStockLevels(warehouseId?: string): Promise<ERPStockLevelRow[]> {
  let q = supabase.from("erp_stock_levels").select("*, product:products(name, name_ar, sku), warehouse:erp_warehouses(name)").order("created_at", { ascending: false }).limit(200);
  if (warehouseId) q = q.eq("warehouse_id", warehouseId);
  const { data } = await q;
  return (data as unknown as ERPStockLevelRow[]) ?? [];
}

export async function updateStockLevel(id: string, payload: Partial<ERPStockLevelRow>): Promise<void> {
  await supabase.from("erp_stock_levels").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

// ---- Stock Transfers ----

export async function getStockTransfers(): Promise<ERPStockTransferRow[]> {
  const { data } = await supabase.from("erp_stock_transfers").select("*").order("created_at", { ascending: false }).limit(100);
  return (data as ERPStockTransferRow[]) ?? [];
}

export async function createStockTransfer(payload: Partial<ERPStockTransferRow>): Promise<ERPStockTransferRow | null> {
  const { data } = await supabase.from("erp_stock_transfers").insert(payload).select("*").maybeSingle();
  return (data as ERPStockTransferRow) ?? null;
}

// ---- Stock Adjustments ----

export async function getStockAdjustments(): Promise<ERPStockAdjustmentRow[]> {
  const { data } = await supabase.from("erp_stock_adjustments").select("*").order("created_at", { ascending: false }).limit(100);
  return (data as ERPStockAdjustmentRow[]) ?? [];
}

export async function createStockAdjustment(payload: Partial<ERPStockAdjustmentRow>): Promise<ERPStockAdjustmentRow | null> {
  const { data } = await supabase.from("erp_stock_adjustments").insert(payload).select("*").maybeSingle();
  return (data as ERPStockAdjustmentRow) ?? null;
}

// ---- Stock Movements ----

export async function getStockMovements(): Promise<ERPStockMovementRow[]> {
  const { data } = await supabase.from("erp_stock_movements").select("*").order("created_at", { ascending: false }).limit(100);
  return (data as ERPStockMovementRow[]) ?? [];
}

export async function recordStockMovement(payload: Partial<ERPStockMovementRow>): Promise<void> {
  await supabase.from("erp_stock_movements").insert(payload);
}

// ---- Suppliers ----

export async function getSuppliers(): Promise<ERPSupplierRow[]> {
  const { data } = await supabase.from("erp_suppliers").select("*").eq("is_active", true).order("name");
  return (data as ERPSupplierRow[]) ?? [];
}

export async function createSupplier(payload: Partial<ERPSupplierRow>): Promise<ERPSupplierRow | null> {
  const { data } = await supabase.from("erp_suppliers").insert(payload).select("*").maybeSingle();
  return (data as ERPSupplierRow) ?? null;
}

export async function updateSupplier(id: string, payload: Partial<ERPSupplierRow>): Promise<void> {
  await supabase.from("erp_suppliers").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

export async function deleteSupplier(id: string): Promise<void> {
  await supabase.from("erp_suppliers").delete().eq("id", id);
}

// ---- Purchase Requests ----

export async function getPurchaseRequests(): Promise<ERPPurchaseRequestRow[]> {
  const { data } = await supabase.from("erp_purchase_requests").select("*").order("created_at", { ascending: false }).limit(100);
  return (data as ERPPurchaseRequestRow[]) ?? [];
}

export async function createPurchaseRequest(payload: Partial<ERPPurchaseRequestRow>): Promise<ERPPurchaseRequestRow | null> {
  const { data } = await supabase.from("erp_purchase_requests").insert(payload).select("*").maybeSingle();
  return (data as ERPPurchaseRequestRow) ?? null;
}

// ---- Purchase Orders ----

export async function getPurchaseOrders(): Promise<ERPPurchaseOrderRow[]> {
  const { data } = await supabase.from("erp_purchase_orders").select("*, supplier:erp_suppliers(name)").order("created_at", { ascending: false }).limit(100);
  return (data as unknown as ERPPurchaseOrderRow[]) ?? [];
}

export async function createPurchaseOrder(payload: Partial<ERPPurchaseOrderRow>): Promise<ERPPurchaseOrderRow | null> {
  const { data } = await supabase.from("erp_purchase_orders").insert(payload).select("*").maybeSingle();
  return (data as ERPPurchaseOrderRow) ?? null;
}

export async function updatePurchaseOrder(id: string, payload: Partial<ERPPurchaseOrderRow>): Promise<void> {
  await supabase.from("erp_purchase_orders").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

export async function getPurchaseOrderItems(poId: string): Promise<ERPPurchaseOrderItemRow[]> {
  const { data } = await supabase.from("erp_purchase_order_items").select("*").eq("po_id", poId).order("created_at");
  return (data as ERPPurchaseOrderItemRow[]) ?? [];
}

// ---- Goods Receipts ----

export async function getGoodsReceipts(): Promise<ERPGoodsReceiptRow[]> {
  const { data } = await supabase.from("erp_goods_receipts").select("*").order("created_at", { ascending: false }).limit(100);
  return (data as ERPGoodsReceiptRow[]) ?? [];
}

export async function createGoodsReceipt(payload: Partial<ERPGoodsReceiptRow>): Promise<ERPGoodsReceiptRow | null> {
  const { data } = await supabase.from("erp_goods_receipts").insert(payload).select("*").maybeSingle();
  return (data as ERPGoodsReceiptRow) ?? null;
}

// ---- Supplier Invoices ----

export async function getSupplierInvoices(): Promise<ERPSupplierInvoiceRow[]> {
  const { data } = await supabase.from("erp_supplier_invoices").select("*, supplier:erp_suppliers(name)").order("created_at", { ascending: false }).limit(100);
  return (data as unknown as ERPSupplierInvoiceRow[]) ?? [];
}

export async function createSupplierInvoice(payload: Partial<ERPSupplierInvoiceRow>): Promise<ERPSupplierInvoiceRow | null> {
  const { data } = await supabase.from("erp_supplier_invoices").insert(payload).select("*").maybeSingle();
  return (data as ERPSupplierInvoiceRow) ?? null;
}

export async function updateSupplierInvoice(id: string, payload: Partial<ERPSupplierInvoiceRow>): Promise<void> {
  await supabase.from("erp_supplier_invoices").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

// ---- Supplier Payments ----

export async function getSupplierPayments(): Promise<ERPSupplierPaymentRow[]> {
  const { data } = await supabase.from("erp_supplier_payments").select("*").order("created_at", { ascending: false }).limit(100);
  return (data as ERPSupplierPaymentRow[]) ?? [];
}

export async function createSupplierPayment(payload: Partial<ERPSupplierPaymentRow>): Promise<ERPSupplierPaymentRow | null> {
  const { data } = await supabase.from("erp_supplier_payments").insert(payload).select("*").maybeSingle();
  return (data as ERPSupplierPaymentRow) ?? null;
}

// ---- BOMs ----

export async function getBOMs(): Promise<ERPBOMRow[]> {
  const { data } = await supabase.from("erp_boms").select("*, product:products(name, sku)").order("created_at", { ascending: false }).limit(100);
  return (data as unknown as ERPBOMRow[]) ?? [];
}

export async function createBOM(payload: Partial<ERPBOMRow>): Promise<ERPBOMRow | null> {
  const { data } = await supabase.from("erp_boms").insert(payload).select("*").maybeSingle();
  return (data as ERPBOMRow) ?? null;
}

export async function getBOMItems(bomId: string): Promise<ERPBOMItemRow[]> {
  const { data } = await supabase.from("erp_bom_items").select("*").eq("bom_id", bomId).order("created_at");
  return (data as ERPBOMItemRow[]) ?? [];
}

// ---- Work Centers ----

export async function getWorkCenters(): Promise<ERPWorkCenterRow[]> {
  const { data } = await supabase.from("erp_work_centers").select("*").order("name").limit(100);
  return (data as ERPWorkCenterRow[]) ?? [];
}

export async function createWorkCenter(payload: Partial<ERPWorkCenterRow>): Promise<ERPWorkCenterRow | null> {
  const { data } = await supabase.from("erp_work_centers").insert(payload).select("*").maybeSingle();
  return (data as ERPWorkCenterRow) ?? null;
}

// ---- Routings ----

export async function getRoutings(): Promise<ERPRoutingRow[]> {
  const { data } = await supabase.from("erp_routings").select("*").order("created_at", { ascending: false }).limit(100);
  return (data as ERPRoutingRow[]) ?? [];
}

// ---- Production Orders ----

export async function getProductionOrders(): Promise<ERPProductionOrderRow[]> {
  const { data } = await supabase.from("erp_production_orders").select("*, product:products(name, sku)").order("created_at", { ascending: false }).limit(100);
  return (data as unknown as ERPProductionOrderRow[]) ?? [];
}

export async function createProductionOrder(payload: Partial<ERPProductionOrderRow>): Promise<ERPProductionOrderRow | null> {
  const { data } = await supabase.from("erp_production_orders").insert(payload).select("*").maybeSingle();
  return (data as ERPProductionOrderRow) ?? null;
}

export async function updateProductionOrder(id: string, payload: Partial<ERPProductionOrderRow>): Promise<void> {
  await supabase.from("erp_production_orders").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

// ---- Work Orders ----

export async function getWorkOrders(productionOrderId?: string): Promise<ERPWorkOrderRow[]> {
  let q = supabase.from("erp_work_orders").select("*").order("step_number", { ascending: true }).limit(200);
  if (productionOrderId) q = q.eq("production_order_id", productionOrderId);
  const { data } = await q;
  return (data as ERPWorkOrderRow[]) ?? [];
}

export async function updateWorkOrder(id: string, payload: Partial<ERPWorkOrderRow>): Promise<void> {
  await supabase.from("erp_work_orders").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

// ---- Quality Control ----

export async function getInspectionPlans(): Promise<ERPInspectionPlanRow[]> {
  const { data } = await supabase.from("erp_inspection_plans").select("*").order("created_at", { ascending: false }).limit(100);
  return (data as ERPInspectionPlanRow[]) ?? [];
}

export async function createInspectionPlan(payload: Partial<ERPInspectionPlanRow>): Promise<ERPInspectionPlanRow | null> {
  const { data } = await supabase.from("erp_inspection_plans").insert(payload).select("*").maybeSingle();
  return (data as ERPInspectionPlanRow) ?? null;
}

export async function getInspections(): Promise<ERPInspectionRow[]> {
  const { data } = await supabase.from("erp_inspections").select("*").order("created_at", { ascending: false }).limit(100);
  return (data as ERPInspectionRow[]) ?? [];
}

export async function createInspection(payload: Partial<ERPInspectionRow>): Promise<ERPInspectionRow | null> {
  const { data } = await supabase.from("erp_inspections").insert(payload).select("*").maybeSingle();
  return (data as ERPInspectionRow) ?? null;
}

export async function updateInspection(id: string, payload: Partial<ERPInspectionRow>): Promise<void> {
  await supabase.from("erp_inspections").update(payload).eq("id", id);
}

export async function getDefects(): Promise<ERPDefectRow[]> {
  const { data } = await supabase.from("erp_defects").select("*").order("created_at", { ascending: false }).limit(100);
  return (data as ERPDefectRow[]) ?? [];
}

export async function createDefect(payload: Partial<ERPDefectRow>): Promise<ERPDefectRow | null> {
  const { data } = await supabase.from("erp_defects").insert(payload).select("*").maybeSingle();
  return (data as ERPDefectRow) ?? null;
}

export async function updateDefect(id: string, payload: Partial<ERPDefectRow>): Promise<void> {
  await supabase.from("erp_defects").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

// ---- Cost Centers ----

export async function getCostCenters(): Promise<ERPCostCenterRow[]> {
  const { data } = await supabase.from("erp_cost_centers").select("*").order("code").limit(100);
  return (data as ERPCostCenterRow[]) ?? [];
}

// ---- Journal Entries ----

export async function getJournalEntries(): Promise<ERPJournalEntryRow[]> {
  const { data } = await supabase.from("erp_journal_entries").select("*").order("entry_date", { ascending: false }).limit(100);
  return (data as ERPJournalEntryRow[]) ?? [];
}

export async function createJournalEntry(payload: Partial<ERPJournalEntryRow>): Promise<ERPJournalEntryRow | null> {
  const { data } = await supabase.from("erp_journal_entries").insert(payload).select("*").maybeSingle();
  return (data as ERPJournalEntryRow) ?? null;
}

export async function getJournalLines(entryId: string): Promise<ERPJournalLineRow[]> {
  const { data } = await supabase.from("erp_journal_lines").select("*").eq("journal_entry_id", entryId).order("created_at");
  return (data as ERPJournalLineRow[]) ?? [];
}

// ---- ERP Activity logging (integrates with CRM activity feed) ----

export async function logERPActivity(entityType: string, entityId: string, activityType: string, description: string, metadata?: Record<string, unknown>): Promise<void> {
  await supabase.from("crm_activity_timeline").insert({
    entity_type: "note" as const,
    entity_id: entityId,
    activity_type: activityType,
    description: `[ERP] ${description}`,
    metadata: { erp_entity: entityType, ...(metadata ?? {}) },
  });
}
