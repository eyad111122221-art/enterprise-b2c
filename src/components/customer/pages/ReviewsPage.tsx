import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { formatDate } from "@/lib/formatUtils";
import type {
  CustomerReview,
  CustomerOrder,
  CustomerOrderItem,
  Product,
} from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Field, Select, Input, Textarea } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { Plus, Star, Pencil, CheckCircle2, ShoppingBag } from "lucide-react";

type ReviewRow = CustomerReview & {
  product: Pick<Product, "name" | "name_ar" | "image_url"> | null;
};

type ReviewableProduct = {
  product_id: string;
  product_name: string;
  product_image: string | null;
  order_id: string;
  order_number: string;
};

export default function ReviewsPage() {
  const { profile } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();

  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [reviewable, setReviewable] = useState<ReviewableProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerReview | null>(null);
  const [saving, setSaving] = useState(false);
  const [productId, setProductId] = useState("");
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  const load = useCallback(async () => {
    if (!profile?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from("customer_reviews")
        .select("*, product:products(name, name_ar, image_url)")
        .eq("customer_id", profile.id)
        .order("created_at", { ascending: false });
      if (err) throw err;
      setReviews((data as ReviewRow[]) ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [profile?.id]);

  const loadReviewable = useCallback(async () => {
    if (!profile?.id) return;
    try {
      // Get delivered order items
      const { data: orders } = await supabase
        .from("customer_orders")
        .select("*, items:customer_order_items(*)")
        .eq("customer_id", profile.id)
        .eq("status", "delivered");

      const allItems: ReviewableProduct[] = [];
      (orders as (CustomerOrder & { items: CustomerOrderItem[] })[] | null)?.forEach((o) => {
        o.items?.forEach((it) => {
          if (it.product_id) {
            allItems.push({
              product_id: it.product_id,
              product_name: it.product_name,
              product_image: it.product_image,
              order_id: o.id,
              order_number: o.order_number,
            });
          }
        });
      });

      // Get already-reviewed product ids
      const { data: existing } = await supabase
        .from("customer_reviews")
        .select("product_id")
        .eq("customer_id", profile.id);
      const reviewedIds = new Set((existing as Pick<CustomerReview, "product_id">[] | null)?.map((r) => r.product_id) ?? []);

      // Filter out already-reviewed (unless editing that one)
      const filtered = allItems.filter((p) => !reviewedIds.has(p.product_id));
      setReviewable(filtered);
    } catch (e) {
      /* error handled */
    }
  }, [profile?.id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (modalOpen) loadReviewable();
  }, [modalOpen, loadReviewable]);

  const productName = (p: Pick<Product, "name" | "name_ar"> | null) =>
    lang === "ar" && p?.name_ar ? p.name_ar : p?.name ?? "—";

  function openNew() {
    setEditing(null);
    setProductId("");
    setRating(5);
    setTitle("");
    setBody("");
    setModalOpen(true);
  }

  function openEdit(review: CustomerReview) {
    setEditing(review);
    setProductId(review.product_id);
    setRating(review.rating);
    setTitle(review.title ?? "");
    setBody(review.body ?? "");
    setModalOpen(true);
  }

  function resetForm() {
    setEditing(null);
    setProductId("");
    setRating(5);
    setTitle("");
    setBody("");
  }

  async function submitReview() {
    if (!profile?.id || !productId) {
      notify(t("error.requiredFields"), "error");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        const { error: err } = await supabase
          .from("customer_reviews")
          .update({
            rating,
            title: title.trim() || null,
            body: body.trim() || null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", editing.id);
        if (err) throw err;
        notify(t("customer.reviewSubmitted"), "success");
      } else {
        // Check unique constraint
        const { data: existing } = await supabase
          .from("customer_reviews")
          .select("id")
          .eq("customer_id", profile.id)
          .eq("product_id", productId)
          .maybeSingle();
        if (existing) {
          notify(t("customer.alreadyReviewed"), "error");
          setSaving(false);
          return;
        }
        const { error: err } = await supabase.from("customer_reviews").insert({
          customer_id: profile.id,
          product_id: productId,
          rating,
          title: title.trim() || null,
          body: body.trim() || null,
          is_verified_purchase: true,
        });
        if (err) throw err;
        notify(t("customer.reviewSubmitted"), "success");
      }
      resetForm();
      setModalOpen(false);
      load();
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div>
        <PageHeader title={t("customer.reviews")} description={t("customer.reviewsSub")} />
        <TableSkeleton rows={5} cols={4} />
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("customer.reviews")} description={t("customer.reviewsSub")} />
        <ErrorState message={error} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={t("customer.reviews")}
        description={t("customer.reviewsSub")}
        action={
          <Button size="sm" onClick={openNew}>
            <Plus className="w-4 h-4" /> {t("customer.writeReview")}
          </Button>
        }
      />

      {reviews.length === 0 ? (
        <EmptyState title={t("customer.noReviews")} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reviews.map((review) => (
            <div
              key={review.id}
              className="bg-white rounded-xl border border-secondary-200 p-4 flex gap-4"
            >
              <div className="w-16 h-16 rounded-lg bg-secondary-100 overflow-hidden shrink-0 flex items-center justify-center">
                {review.product?.image_url ? (
                  <img
                    src={review.product.image_url}
                    alt={productName(review.product)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ShoppingBag className="w-6 h-6 text-secondary-300" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-600 text-secondary-900 truncate">
                    {productName(review.product)}
                  </p>
                  <button
                    onClick={() => openEdit(review)}
                    className="shrink-0 p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50 transition-colors"
                    title={t("customer.editReview")}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <StarRating value={review.rating} />
                  {review.is_verified_purchase && (
                    <Badge tone="success" className="text-[10px]">
                      <CheckCircle2 className="w-3 h-3" /> {t("customer.verifiedPurchase")}
                    </Badge>
                  )}
                </div>
                {review.title && (
                  <p className="text-sm font-600 text-secondary-800 mt-2">{review.title}</p>
                )}
                {review.body && (
                  <p className="text-xs text-secondary-500 mt-1 line-clamp-2">{review.body}</p>
                )}
                <p className="text-xs text-secondary-400 mt-2">{formatDate(review.created_at, lang)}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Write/Edit Review Modal */}
      <Modal
        open={modalOpen}
        title={editing ? t("customer.editReview") : t("customer.writeReview")}
        description={t("customer.reviewsSub")}
        onClose={() => {
          setModalOpen(false);
          resetForm();
        }}
        size="md"
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setModalOpen(false);
                resetForm();
              }}
            >
              {t("common.cancel")}
            </Button>
            <Button size="sm" loading={saving} onClick={submitReview}>
              {t("common.save")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {!editing && (
            <Field label={t("customer.selectProduct")} required>
              {reviewable.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-6 text-center border border-dashed border-secondary-200 rounded-xl">
                  <ShoppingBag className="w-7 h-7 text-secondary-300 mb-2" />
                  <p className="text-sm text-secondary-400">{t("customer.noReviews")}</p>
                </div>
              ) : (
                <Select
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  placeholder={t("customer.selectProduct")}
                  options={reviewable.map((p) => ({
                    value: p.product_id,
                    label: `${p.product_name} (${p.order_number})`,
                  }))}
                />
              )}
            </Field>
          )}

          <Field label={t("customer.rating")} required>
            <StarRatingSelector value={rating} onChange={setRating} />
          </Field>

          <Field label={t("customer.reviewTitle")}>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>

          <Field label={t("customer.reviewBody")}>
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}

function StarRating({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={`w-3.5 h-3.5 ${
            i < value ? "fill-warning-400 text-warning-400" : "text-secondary-200"
          }`}
        />
      ))}
    </div>
  );
}

function StarRatingSelector({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  const [hover, setHover] = useState(0);
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: 5 }).map((_, i) => {
        const starVal = i + 1;
        const active = (hover || value) >= starVal;
        return (
          <button
            key={i}
            type="button"
            onClick={() => onChange(starVal)}
            onMouseEnter={() => setHover(starVal)}
            onMouseLeave={() => setHover(0)}
            className="p-0.5 rounded transition-colors hover:bg-secondary-100"
            aria-label={`${starVal} stars`}
          >
            <Star
              className={`w-7 h-7 transition-colors ${
                active ? "fill-warning-400 text-warning-400" : "text-secondary-300"
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}
