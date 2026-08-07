import { supabase } from "@/lib/supabase";

export interface SearchResult {
  id: string;
  type: "order" | "product" | "user";
  title: string;
  subtitle: string;
  link: string;
}

export async function globalSearch(query: string): Promise<SearchResult[]> {
  if (!query.trim()) return [];
  const escaped = query.trim().replace(/[%_]/g, (m) => "\\" + m);
  const term = `%${escaped}%`;
  const results: SearchResult[] = [];

  const [ordersRes, productsRes, usersRes] = await Promise.all([
    supabase.from("customer_orders")
      .select("id, order_number, status, total")
      .ilike("order_number", term)
      .limit(5),
    supabase.from("products")
      .select("id, name, sku")
      .or(`name.ilike.${term},sku.ilike.${term}`)
      .limit(5),
    supabase.from("profiles")
      .select("id, email, full_name, role, company_name")
      .or(`email.ilike.${term},full_name.ilike.${term},company_name.ilike.${term}`)
      .limit(5),
  ]);

  if (ordersRes.data) {
    for (const o of ordersRes.data) {
      results.push({
        id: o.id, type: "order",
        title: o.order_number,
        subtitle: `Order - ${o.status}`,
        link: `/customer?section=cu-orders`,
      });
    }
  }
  if (productsRes.data) {
    for (const p of productsRes.data) {
      results.push({
        id: p.id, type: "product",
        title: p.name,
        subtitle: `Product - ${p.sku ?? ""}`,
        link: `/marketplace?section=product&productId=${p.id}`,
      });
    }
  }
  if (usersRes.data) {
    for (const u of usersRes.data) {
      results.push({
        id: u.id, type: "user",
        title: u.full_name ?? u.company_name ?? u.email,
        subtitle: `User - ${u.role}`,
        link: `/admin?section=users`,
      });
    }
  }

  return results;
}
