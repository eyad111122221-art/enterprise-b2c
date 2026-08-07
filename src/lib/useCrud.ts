import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/context/LanguageContext";

interface UseCrudOptions {
  table: string;
  select?: string;
  countryKey?: string;
  order?: { column: string; ascending?: boolean };
  filter?: { column: string; value: string | null };
}

export function useCrud<T extends { id: string }>(opts: UseCrudOptions) {
  const { table, select = "*", order, filter } = opts;
  const { notify } = useToast();
  const { t } = useLang();
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const buildQuery = useCallback(() => {
    let q = supabase.from(table).select(select);
    if (filter) {
      if (filter.value === null) {
        q = q.is(filter.column, null);
      } else {
        q = q.eq(filter.column, filter.value);
      }
    }
    if (order) {
      q = q.order(order.column, { ascending: order.ascending ?? true });
    }
    return q;
  }, [table, select, filter, order]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: qErr } = await buildQuery();
    if (qErr) {
      setError(qErr.message);
      setRows([]);
    } else {
      setRows((data as unknown as T[]) ?? []);
    }
    setLoading(false);
  }, [buildQuery]);

  useEffect(() => {
    load();
  }, [load]);

  const create = useCallback(
    async (payload: Record<string, unknown>): Promise<T | null> => {
      const { data, error: qErr } = await supabase.from(table).insert(payload).select(select).maybeSingle();
      if (qErr) {
        notify(qErr.message, "error");
        return null;
      }
      notify(t("common.created"));
      await load();
      return (data as unknown as T) ?? null;
    },
    [table, select, load, notify, t]
  );

  const update = useCallback(
    async (id: string, payload: Record<string, unknown>): Promise<T | null> => {
      const { data, error: qErr } = await supabase
        .from(table)
        .update(payload)
        .eq("id", id)
        .select(select)
        .maybeSingle();
      if (qErr) {
        notify(qErr.message, "error");
        return null;
      }
      notify(t("common.saved"));
      await load();
      return (data as unknown as T) ?? null;
    },
    [table, select, load, notify, t]
  );

  const remove = useCallback(
    async (id: string): Promise<boolean> => {
      const { error: qErr } = await supabase.from(table).delete().eq("id", id);
      if (qErr) {
        notify(qErr.message, "error");
        return false;
      }
      notify(t("common.deleted"));
      await load();
      return true;
    },
    [table, load, notify, t]
  );

  return { rows, loading, error, reload: load, create, update, remove };
}
