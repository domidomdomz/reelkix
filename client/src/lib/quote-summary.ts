import { DEFAULT_CURRENCY, type QuotationPublic } from "@reelkix/shared";
import { formatPrice } from "./format";

export function getQuotationUrl(code: string, origin?: string): string {
  const resolvedOrigin =
    origin ?? (typeof window !== "undefined" ? window.location.origin : "");
  return `${resolvedOrigin.replace(/\/$/, "")}/q/${encodeURIComponent(code)}`;
}

export function buildQuoteSummary(quote: QuotationPublic, origin?: string): string {
  const link = getQuotationUrl(quote.code, origin);
  const lines: string[] = [`reelkix Quotation: ${quote.code}`];

  const aiModel = quote.aiResult
    ? `${quote.aiResult.brand} ${quote.aiResult.modelName}`.trim()
    : null;
  const model = quote.quotedModelName ?? aiModel;

  if (quote.status === "PENDING_QUOTE") {
    lines.push("Status: Pending manual quote from reelkix");
    if (model) {
      lines.push(`Item: ${model}`);
    }
  } else if (quote.status === "UNAVAILABLE") {
    lines.push("Status: Unavailable");
    if (model) {
      lines.push(`Item: ${model}`);
    }
  } else if (quote.status === "EXPIRED") {
    lines.push("Status: Expired");
    if (model) {
      lines.push(`Item: ${model}`);
    }
  } else {
    if (model) {
      lines.push(`Model: ${model}`);
    }
    if (quote.quotedFactoryName) {
      lines.push(`Factory: ${quote.quotedFactoryName}`);
    }
    if (quote.quotedPriceCents !== null) {
      lines.push(`Price: ${formatPrice(quote.quotedPriceCents, DEFAULT_CURRENCY)}`);
    }
  }

  if (quote.preferredSize) {
    lines.push(`Preferred Size: ${quote.preferredSize}`);
  }

  lines.push(`Link: ${link}`);
  return lines.join("\n");
}
