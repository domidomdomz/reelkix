import {
  DEFAULT_CURRENCY,
  QUOTATION_STATUSES,
  type QuotationAdmin,
  type QuotationStatus,
} from "@reelkix/shared";
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { AdminLayout } from "../../components/AdminLayout";
import { StatusPill } from "../../components/StatusPill";
import { fetchAdminQuotations, updateAdminQuotation } from "../../lib/admin-api";
import { formatPrice } from "../../lib/format";

type StatusFilter = QuotationStatus | "ALL";

interface QuoteDraft {
  quotedModelName: string;
  quotedFactoryName: string;
  quotedPricePhp: string;
  adminNotes: string;
}

function createDraftFromQuotation(q: QuotationAdmin): QuoteDraft {
  return {
    quotedModelName: q.quotedModelName ?? q.aiResult?.modelName ?? "",
    quotedFactoryName: q.quotedFactoryName ?? "",
    quotedPricePhp:
      q.quotedPriceCents !== null ? String(q.quotedPriceCents / 100) : "",
    adminNotes: q.adminNotes ?? "",
  };
}

export function AdminQuotationsPage() {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("PENDING_QUOTE");
  const [quotations, setQuotations] = useState<QuotationAdmin[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ message: string; code?: string } | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<QuoteDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchAdminQuotations(
      {
        status: statusFilter === "ALL" ? undefined : statusFilter,
        limit: 50,
        offset: 0,
      },
      controller.signal,
    )
      .then((response) => {
        if (controller.signal.aborted) return;
        setQuotations(response.items);
        setTotal(response.total);
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Failed to load quotations");
        setLoading(false);
      });

    return () => controller.abort();
  }, [statusFilter]);

  function openQuoteEditor(quotation: QuotationAdmin) {
    setEditingId(quotation.id);
    setDraft(createDraftFromQuotation(quotation));
    setFormError(null);
  }

  function closeQuoteEditor() {
    setEditingId(null);
    setDraft(null);
    setFormError(null);
  }

  async function handleSaveQuote(event: FormEvent<HTMLFormElement>, quotation: QuotationAdmin) {
    event.preventDefault();
    if (!draft) return;

    setFormError(null);
    setFeedback(null);

    const parsedPrice = Number(draft.quotedPricePhp);
    if (!draft.quotedPricePhp.trim() || !Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setFormError("Please enter a valid non-negative price in PHP.");
      return;
    }

    setSaving(true);
    try {
      const updated = await updateAdminQuotation(quotation.id, {
        quotedModelName: draft.quotedModelName.trim() || null,
        quotedFactoryName: draft.quotedFactoryName.trim() || null,
        quotedPriceCents: Math.round(parsedPrice * 100),
        adminNotes: draft.adminNotes.trim() || null,
        status: "QUOTED",
      });

      setQuotations((prev) =>
        statusFilter === "ALL" || updated.status === statusFilter
          ? prev.map((item) => (item.id === updated.id ? updated : item))
          : prev.filter((item) => item.id !== updated.id),
      );
      closeQuoteEditor();
      setFeedback({
        message: `Quotation ${updated.code} marked as QUOTED.`,
        code: updated.code,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save quotation");
    } finally {
      setSaving(false);
    }
  }

  async function handleMarkUnavailable(quotation: QuotationAdmin) {
    if (!draft) return;

    setFormError(null);
    setFeedback(null);
    setSaving(true);

    try {
      const updated = await updateAdminQuotation(quotation.id, {
        adminNotes: draft.adminNotes.trim() || null,
        status: "UNAVAILABLE",
      });

      setQuotations((prev) =>
        statusFilter === "ALL" || updated.status === statusFilter
          ? prev.map((item) => (item.id === updated.id ? updated : item))
          : prev.filter((item) => item.id !== updated.id),
      );
      closeQuoteEditor();
      setFeedback({
        message: `Quotation ${updated.code} marked as UNAVAILABLE.`,
        code: updated.code,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to update quotation");
    } finally {
      setSaving(false);
    }
  }

  const filterOptions: readonly StatusFilter[] = [...QUOTATION_STATUSES, "ALL"];

  return (
    <AdminLayout
      title="Quotations"
      description="Review customer scans, price pending quotations, or mark items unavailable."
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-neutral-200 bg-white p-1 text-xs">
          {filterOptions.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => {
                setStatusFilter(option);
                closeQuoteEditor();
              }}
              className={`rounded-md px-3 py-1.5 font-medium ${
                statusFilter === option
                  ? "bg-neutral-900 text-white"
                  : "text-neutral-700 hover:bg-neutral-100"
              }`}
            >
              {option === "ALL" ? "All" : option.replace("_", " ")}
            </button>
          ))}
        </div>
        <span className="text-xs text-neutral-500">{total} quotation(s)</span>
      </div>

      {feedback && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
        >
          <span>{feedback.message}</span>
          {feedback.code && (
            <Link
              to={`/q/${feedback.code}`}
              className="font-semibold underline hover:text-emerald-950"
            >
              View public page /q/{feedback.code}
            </Link>
          )}
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
        >
          {error}
        </p>
      )}

      {loading ? (
        <p role="status" className="text-sm text-neutral-600">
          Loading quotations…
        </p>
      ) : quotations.length === 0 ? (
        <p className="rounded-xl border border-neutral-200 bg-white p-6 text-sm text-neutral-600">
          No quotations in this status.
        </p>
      ) : (
        <ul className="space-y-4">
          {quotations.map((quotation) => {
            const isEditing = editingId === quotation.id && draft !== null;

            return (
              <li
                key={quotation.id}
                className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-4">
                    {quotation.customerImageUrl && (
                      <img
                        src={quotation.customerImageUrl}
                        alt={`Customer upload for ${quotation.code}`}
                        className="h-20 w-20 rounded-lg border border-neutral-200 object-cover"
                      />
                    )}
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/q/${quotation.code}`}
                          className="font-mono text-sm font-bold text-neutral-900 underline"
                        >
                          {quotation.code}
                        </Link>
                        <StatusPill status={quotation.status} />
                        <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-600">
                          {quotation.source}
                        </span>
                      </div>

                      <div className="text-sm font-medium text-neutral-900">
                        {quotation.quotedModelName ??
                          quotation.aiResult?.modelName ??
                          "Unidentified item"}
                      </div>

                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-600">
                        {quotation.quotedFactoryName && (
                          <span>Factory: {quotation.quotedFactoryName}</span>
                        )}
                        {quotation.quotedPriceCents !== null && (
                          <span className="font-semibold text-neutral-900">
                            Price: {formatPrice(quotation.quotedPriceCents, DEFAULT_CURRENCY)}
                          </span>
                        )}
                        <span>Created: {new Date(quotation.createdAt).toLocaleString()}</span>
                      </div>

                      {quotation.aiResult && (
                        <div className="mt-1 rounded-lg bg-neutral-50 p-2 text-xs text-neutral-700">
                          <span className="font-semibold">AI Vision:</span>{" "}
                          {[quotation.aiResult.brand, quotation.aiResult.modelName]
                            .filter(Boolean)
                            .join(" ") || "Unknown"}{" "}
                          {quotation.aiResult.colorway ? `(${quotation.aiResult.colorway})` : ""} ·
                          Confidence: {quotation.aiResult.confidenceLevel}
                          {quotation.aiResult.reasoning && (
                            <p className="mt-0.5 text-neutral-600">
                              {quotation.aiResult.reasoning}
                            </p>
                          )}
                        </div>
                      )}

                      {quotation.adminNotes && (
                        <p className="text-xs text-neutral-600">
                          <span className="font-semibold">Admin notes:</span>{" "}
                          {quotation.adminNotes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {!isEditing ? (
                      <button
                        type="button"
                        onClick={() => openQuoteEditor(quotation)}
                        className="rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800"
                      >
                        {quotation.status === "PENDING_QUOTE" ? "Price Quote" : "Edit Quote"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={closeQuoteEditor}
                        className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>

                {isEditing && draft && (
                  <form
                    onSubmit={(e) => handleSaveQuote(e, quotation)}
                    className="mt-4 grid gap-3 border-t border-neutral-200 pt-4 md:grid-cols-3"
                  >
                    <div>
                      <label
                        htmlFor={`model-${quotation.id}`}
                        className="block text-xs font-medium text-neutral-700"
                      >
                        Model Name
                      </label>
                      <input
                        id={`model-${quotation.id}`}
                        type="text"
                        required
                        value={draft.quotedModelName}
                        onChange={(e) =>
                          setDraft({ ...draft, quotedModelName: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`factory-${quotation.id}`}
                        className="block text-xs font-medium text-neutral-700"
                      >
                        Factory / Batch
                      </label>
                      <input
                        id={`factory-${quotation.id}`}
                        type="text"
                        value={draft.quotedFactoryName}
                        onChange={(e) =>
                          setDraft({ ...draft, quotedFactoryName: e.target.value })
                        }
                        placeholder="e.g. LJR, GX"
                        className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`price-${quotation.id}`}
                        className="block text-xs font-medium text-neutral-700"
                      >
                        Quoted Price (PHP)
                      </label>
                      <input
                        id={`price-${quotation.id}`}
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={draft.quotedPricePhp}
                        onChange={(e) =>
                          setDraft({ ...draft, quotedPricePhp: e.target.value })
                        }
                        placeholder="6500"
                        className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                      />
                    </div>

                    <div className="md:col-span-3">
                      <label
                        htmlFor={`notes-${quotation.id}`}
                        className="block text-xs font-medium text-neutral-700"
                      >
                        Internal Admin Notes (not shown to customer)
                      </label>
                      <textarea
                        id={`notes-${quotation.id}`}
                        rows={2}
                        value={draft.adminNotes}
                        onChange={(e) =>
                          setDraft({ ...draft, adminNotes: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                      />
                    </div>

                    {formError && (
                      <p role="alert" className="text-sm text-rose-700 md:col-span-3">
                        {formError}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 md:col-span-3">
                      <button
                        type="submit"
                        disabled={saving}
                        className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        {saving ? "Saving…" : "Save Quote (QUOTED)"}
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleMarkUnavailable(quotation)}
                        className="rounded-lg border border-rose-300 px-4 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                      >
                        Mark Unavailable
                      </button>
                    </div>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </AdminLayout>
  );
}
