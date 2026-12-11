import { QRCodeSVG } from "qrcode.react";
import { getQuotationUrl } from "../lib/quote-summary";

export interface QuoteQrProps {
  code: string;
  size?: number;
}

export function QuoteQr({ code, size = 180 }: QuoteQrProps) {
  const url = getQuotationUrl(code);

  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-neutral-200 bg-white p-4">
      <QRCodeSVG
        value={url}
        size={size}
        level="M"
        title={`QR code for quotation ${code}`}
      />
      <p className="text-center text-xs text-neutral-500">
        Scan to open quotation <span className="font-mono font-semibold text-neutral-800">{code}</span>
      </p>
    </div>
  );
}
