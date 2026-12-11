import { PREFERRED_SIZE_MAX_LENGTH } from "@reelkix/shared";

export interface PreferredSizeFieldProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string | null;
  disabled?: boolean;
}

/** Optional customer size preference, sent with the quotation request. Not required. */
export function PreferredSizeField({
  id,
  value,
  onChange,
  hint,
  disabled = false,
}: PreferredSizeFieldProps) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium text-neutral-900">
        Preferred size <span className="font-normal text-neutral-500">(optional)</span>
      </label>
      <input
        id={id}
        type="text"
        value={value}
        maxLength={PREFERRED_SIZE_MAX_LENGTH}
        disabled={disabled}
        autoComplete="off"
        placeholder="e.g. US 10, EU 44, L"
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm disabled:opacity-50"
      />
      {hint ? <p className="text-xs text-neutral-500">{hint}</p> : null}
    </div>
  );
}
