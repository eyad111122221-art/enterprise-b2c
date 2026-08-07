import { useState, useEffect, useCallback } from "react";

const WISHLIST_KEY = "eseg_wishlist";
const COMPARE_KEY = "eseg_compare";
const MAX_COMPARE = 4;

export interface WishlistItem {
  id: string;
  name: string;
  name_ar?: string | null;
  image_url?: string | null;
  base_price: number;
  factory_name?: string;
}

export interface CompareItem extends WishlistItem {
  category_name?: string | null;
  brand_name?: string | null;
  unit_name?: string | null;
  weight_kg?: number | null;
  sku?: string | null;
  barcode?: string | null;
  factory_id?: string;
  category_id?: string | null;
  brand_id?: string | null;
}

export function useWishlist() {
  const [items, setItems] = useState<WishlistItem[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(WISHLIST_KEY);
      if (raw) setItems(JSON.parse(raw));
    } catch { /* noop */ }
  }, []);

  const persist = useCallback((next: WishlistItem[]) => {
    setItems(next);
    try { localStorage.setItem(WISHLIST_KEY, JSON.stringify(next)); } catch { /* noop */ }
  }, []);

  const has = useCallback((id: string) => items.some((i) => i.id === id), [items]);

  const toggle = useCallback((item: WishlistItem) => {
    if (items.some((i) => i.id === item.id)) {
      persist(items.filter((i) => i.id !== item.id));
    } else {
      persist([...items, item]);
    }
  }, [items, persist]);

  const remove = useCallback((id: string) => {
    persist(items.filter((i) => i.id !== id));
  }, [items, persist]);

  const clear = useCallback(() => persist([]), [persist]);

  return { items, has, toggle, remove, clear, count: items.length };
}

export function useCompare() {
  const [items, setItems] = useState<CompareItem[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(COMPARE_KEY);
      if (raw) setItems(JSON.parse(raw));
    } catch { /* noop */ }
  }, []);

  const persist = useCallback((next: CompareItem[]) => {
    setItems(next);
    try { localStorage.setItem(COMPARE_KEY, JSON.stringify(next)); } catch { /* noop */ }
  }, []);

  const has = useCallback((id: string) => items.some((i) => i.id === id), [items]);

  const canAdd = useCallback(() => items.length < MAX_COMPARE, [items.length]);

  const toggle = useCallback((item: CompareItem) => {
    if (items.some((i) => i.id === item.id)) {
      persist(items.filter((i) => i.id !== item.id));
    } else if (items.length < MAX_COMPARE) {
      persist([...items, item]);
    }
  }, [items, persist]);

  const remove = useCallback((id: string) => {
    persist(items.filter((i) => i.id !== id));
  }, [items, persist]);

  const clear = useCallback(() => persist([]), [persist]);

  return { items, has, toggle, remove, clear, count: items.length, max: MAX_COMPARE, canAdd };
}
