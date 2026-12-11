import type { QuotationStatus } from "@reelkix/shared";

const STATUS_CONFIG: Record<QuotationStatus, { label: string; className: string }> = {
  SCANNED: {
    label: "Scanned Only",
    className: "bg-sky-100 text-sky-800",
  },
  QUOTED: {
    label: "Quoted",
    className: "bg-emerald-100 text-emerald-800",
  },
  PENDING_QUOTE: {
    label: "Pending Quote",
    className: "bg-amber-100 text-amber-800",
  },
  UNAVAILABLE: {
    label: "Unavailable",
    className: "bg-rose-100 text-rose-800",
  },
  EXPIRED: {
    label: "Expired",
    className: "bg-neutral-200 text-neutral-700",
  },
};

export interface StatusPillProps {
  status: QuotationStatus;
}

export function StatusPill({ status }: StatusPillProps) {
  const { label, className } = STATUS_CONFIG[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${className}`}
    >
      {label}
    </span>
  );
}
