import { DEFAULT_CURRENCY } from "@reelkix/shared";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { QuoteQr } from "../components/QuoteQr";
import { StatusPill } from "../components/StatusPill";
import { useAsync } from "../hooks/useAsync";
import { fetchQuotation } from "../lib/api";
import { formatPrice } from "../lib/format";
import { buildQuoteSummary } from "../lib/quote-summary";
import { FB_URL, IG_URL, TIKTOK_URL } from "../lib/social";

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export function QuotationPage() {
  const { code = "" } = useParams();
  const state = useAsync((signal) => fetchQuotation(code, signal), [code]);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "fallback">("idle");

  if (state.status === "loading") {
    return (
      <p className="mx-auto max-w-2xl p-4" role="status">
        Loading quotation…
      </p>
    );
  }

  if (state.status === "error") {
    return (
      <p className="mx-auto max-w-2xl p-4 text-rose-700" role="alert">
        {state.message}
      </p>
    );
  }

  if (!state.data) {
    return (
      <section className="mx-auto max-w-2xl space-y-3 p-4">
        <h1 className="text-xl font-bold">Quotation not found</h1>
        <p className="text-sm text-neutral-600">
          We couldn&apos;t find a quotation with code <span className="font-mono">{code}</span>.
        </p>
        <Link to="/" className="inline-block text-sm underline">
          Back to catalogue
        </Link>
      </section>
    );
  }

  const quote = state.data;
  const summary = buildQuoteSummary(quote);
  const aiModel = quote.aiResult
    ? `${quote.aiResult.brand} ${quote.aiResult.modelName}`.trim()
    : null;
  const displayModel = quote.quotedModelName ?? aiModel ?? "Item pending identification";

  async function handleCopySummary() {
    try {
      if (!navigator.clipboard?.writeText) {
        setCopyStatus("fallback");
        return;
      }
      await navigator.clipboard.writeText(summary);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("fallback");
    }
  }

  return (
    <article className="mx-auto max-w-2xl space-y-6 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to="/" className="text-sm underline">
          Back to catalogue
        </Link>
        <StatusPill status={quote.status} />
      </div>

      <section className="space-y-4 rounded-xl border border-neutral-200 bg-white p-5 shadow-sm">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-neutral-500">
            Quotation Code
          </p>
          <h1 className="font-mono text-2xl font-bold tracking-tight">{quote.code}</h1>
        </div>

        {quote.customerImageUrl && (
          <div className="overflow-hidden rounded-lg border border-neutral-200 bg-neutral-50">
            <img
              src={quote.customerImageUrl}
              alt="Submitted item"
              className="max-h-72 w-full object-contain"
            />
          </div>
        )}

        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          <dt className="text-neutral-500">Item</dt>
          <dd className="font-medium text-neutral-900">{displayModel}</dd>

          {quote.quotedFactoryName && (
            <>
              <dt className="text-neutral-500">Factory</dt>
              <dd className="font-medium text-neutral-900">{quote.quotedFactoryName}</dd>
            </>
          )}

          {quote.preferredSize && (
            <>
              <dt className="text-neutral-500">Preferred size</dt>
              <dd className="font-medium text-neutral-900">{quote.preferredSize}</dd>
            </>
          )}

          <dt className="text-neutral-500">Price</dt>
          <dd className="font-semibold text-neutral-900">
            {quote.quotedPriceCents !== null
              ? formatPrice(quote.quotedPriceCents, DEFAULT_CURRENCY)
              : "Pending manual quote from reelkix"}
          </dd>

          <dt className="text-neutral-500">Created</dt>
          <dd>{formatDateTime(quote.createdAt)}</dd>

          {quote.expiresAt && (
            <>
              <dt className="text-neutral-500">Valid until</dt>
              <dd>{formatDateTime(quote.expiresAt)}</dd>
            </>
          )}
        </dl>

        {quote.status === "PENDING_QUOTE" && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            This item is pending a manual quote from reelkix. Share your quotation code with us on
            social media or check back shortly.
          </p>
        )}

        {quote.status === "UNAVAILABLE" && (
          <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
            This item is currently unavailable. Message reelkix to ask about restocks or
            alternatives.
          </p>
        )}

        {quote.status === "EXPIRED" && (
          <p className="rounded-lg border border-neutral-200 bg-neutral-100 p-3 text-sm text-neutral-700">
            This quotation has expired. Request a fresh quote from the catalogue or scan the item
            again for updated pricing.
          </p>
        )}
      </section>

      <QuoteQr code={quote.code} />

      <section className="space-y-3 rounded-xl border border-neutral-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold">Share with reelkix</h2>
        <p className="text-sm text-neutral-600">
          Copy your quotation summary and send it to our Facebook, Instagram, or TikTok page to
          proceed with your order.
        </p>

        <button
          type="button"
          onClick={() => void handleCopySummary()}
          className="w-full rounded-xl bg-neutral-900 px-4 py-3 text-sm font-semibold text-white"
        >
          {copyStatus === "copied" ? "Copied quote summary" : "Copy quote summary"}
        </button>

        {copyStatus === "fallback" && (
          <div className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <p className="font-medium">
              Automatic copy is unavailable in this browser. Copy the summary below manually:
            </p>
            <pre className="whitespace-pre-wrap break-all font-mono text-neutral-800">
              {summary}
            </pre>
          </div>
        )}

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <a
            href={FB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center rounded-xl border border-neutral-300 px-4 py-2.5 text-sm font-semibold text-neutral-900 hover:bg-neutral-50"
          >
            Message on Facebook
          </a>
          <a
            href={IG_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center rounded-xl border border-neutral-300 px-4 py-2.5 text-sm font-semibold text-neutral-900 hover:bg-neutral-50"
          >
            Message on Instagram
          </a>
          <a
            href={TIKTOK_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center rounded-xl border border-neutral-300 px-4 py-2.5 text-sm font-semibold text-neutral-900 hover:bg-neutral-50"
          >
            Message on TikTok
          </a>
        </div>
      </section>
    </article>
  );
}
