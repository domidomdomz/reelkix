import type { ConfidenceLevel } from "@reelkix/shared";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PreferredSizeField } from "../components/PreferredSizeField";
import { ScanOverlay } from "../components/ScanOverlay";
import { useCamera } from "../hooks/useCamera";
import { requestManualQuotation, scanImage } from "../lib/api";
import { compressImage } from "../lib/image-compress";
import { beginScanSuccess, finishScanSuccess, type ScanState } from "./scan-state";

const CONFIDENCE_STYLES: Record<ConfidenceLevel, string> = {
  high: "bg-emerald-100 text-emerald-800",
  medium: "bg-amber-100 text-amber-800",
  low: "bg-rose-100 text-rose-800",
};

export function ScanPage() {
  const navigate = useNavigate();
  const camera = useCamera("environment");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedBlob, setSelectedBlob] = useState<Blob | null>(null);
  const [scanState, setScanState] = useState<ScanState>({ status: "idle" });
  const [requestingQuote, setRequestingQuote] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [preferredSize, setPreferredSize] = useState("");

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = camera.stream;
  }, [camera.stream]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  async function runScan(blob: Blob) {
    setScanState({ status: "scanning" });
    try {
      const compressed = await compressImage(blob, 1280);
      const result = await scanImage(compressed);
      setScanState(beginScanSuccess(result));
    } catch (err: unknown) {
      setScanState({
        status: "error",
        message: err instanceof Error ? err.message : "Failed to scan image",
      });
    }
  }

  function setPreviewAndScan(blob: Blob) {
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(blob);
    });
    setSelectedBlob(blob);
    void runScan(blob);
  }

  async function handleCapture() {
    if (!videoRef.current) return;
    try {
      const frame = await camera.captureFrame(videoRef.current);
      camera.stopCamera();
      setPreviewAndScan(frame);
    } catch (err: unknown) {
      setScanState({
        status: "error",
        message: err instanceof Error ? err.message : "Failed to capture photo",
      });
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    camera.stopCamera();
    setPreviewAndScan(file);
    event.target.value = "";
  }

  function handleReset() {
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setSelectedBlob(null);
    setScanState({ status: "idle" });
    setQuoteError(null);
    setPreferredSize("");
  }

  async function handleGetQuotation(code: string) {
    setRequestingQuote(true);
    setQuoteError(null);
    try {
      await requestManualQuotation(code, preferredSize.trim() || null);
      navigate(`/q/${encodeURIComponent(code)}`);
    } catch (err: unknown) {
      setQuoteError(err instanceof Error ? err.message : "Failed to request quotation");
      setRequestingQuote(false);
    }
  }

  return (
    <section className="mx-auto max-w-2xl space-y-6 p-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Scan an Item</h1>
        <p className="text-sm text-neutral-600">
          Take a photo with your camera or upload from your gallery to identify sneakers or apparel.
        </p>
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          Note: We use a free AI model to identify items, so please expect that it may make mistakes
          sometimes.
        </p>
      </div>

      {camera.status === "active" && (
        <div className="space-y-3">
          <div className="relative overflow-hidden rounded-xl bg-black">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="aspect-[4/3] w-full object-cover"
            />
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void handleCapture()}
              className="rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-semibold text-white"
            >
              Capture Photo
            </button>
            <button
              type="button"
              onClick={() => void camera.toggleFacingMode()}
              className="rounded-lg border border-neutral-300 px-4 py-2.5 text-sm font-medium"
            >
              Switch to {camera.facingMode === "environment" ? "Front" : "Back"} Camera
            </button>
            <button
              type="button"
              onClick={camera.stopCamera}
              className="rounded-lg border border-neutral-300 px-4 py-2.5 text-sm font-medium text-neutral-700"
            >
              Close Camera
            </button>
          </div>
        </div>
      )}

      {camera.status !== "active" && (
        <div className="flex flex-wrap gap-3">
          {camera.isSupported && (
            <button
              type="button"
              disabled={camera.status === "starting"}
              onClick={() => void camera.startCamera()}
              className="rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {camera.status === "starting" ? "Starting Camera…" : "Open Camera"}
            </button>
          )}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="rounded-lg border border-neutral-300 px-4 py-2.5 text-sm font-medium"
          >
            Choose from Gallery
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="sr-only"
            aria-label="Upload item photo"
          />
        </div>
      )}

      {camera.error && (
        <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          {camera.error}
        </p>
      )}

      {previewUrl && (
        <div className="space-y-3">
          <div className="relative overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50">
            <img
              src={previewUrl}
              alt="Captured item preview"
              className="max-h-96 w-full object-contain"
            />
            {(scanState.status === "scanning" || scanState.status === "completing") && (
              <ScanOverlay
                completing={scanState.status === "completing"}
                onComplete={() => {
                  setScanState((prev) => finishScanSuccess(prev) ?? prev);
                }}
              />
            )}
          </div>

          {(scanState.status === "scanning" || scanState.status === "completing") && (
            <p role="status" className="text-sm text-neutral-600">
              Identifying item…
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            {selectedBlob && scanState.status === "error" && (
              <button
                type="button"
                onClick={() => void runScan(selectedBlob)}
                className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white"
              >
                Retry Scan
              </button>
            )}
            <button
              type="button"
              onClick={handleReset}
              className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium"
            >
              Scan Another Photo
            </button>
          </div>
        </div>
      )}

      {scanState.status === "error" && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {scanState.message}
        </p>
      )}

      {scanState.status === "ready" && (
        <div className="space-y-4 rounded-xl border border-neutral-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-neutral-500">
                {scanState.data.identification.category}
              </p>
              <h2 className="text-xl font-bold">
                {scanState.data.identification.brand} {scanState.data.identification.modelName}
              </h2>
              {scanState.data.identification.colorway && (
                <p className="text-sm text-neutral-600">
                  Colorway: {scanState.data.identification.colorway}
                </p>
              )}
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${CONFIDENCE_STYLES[scanState.data.identification.confidenceLevel]}`}
            >
              {scanState.data.identification.confidenceLevel} confidence
            </span>
          </div>

          {scanState.data.identification.reasoning && (
            <p className="text-sm text-neutral-700">{scanState.data.identification.reasoning}</p>
          )}

          {scanState.data.identification.topCandidates.length > 0 && (
            <div className="space-y-1">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
                Top Candidates
              </h3>
              <ul className="list-disc pl-5 text-sm text-neutral-700">
                {scanState.data.identification.topCandidates.map((candidate) => (
                  <li key={candidate}>{candidate}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-4 border-t border-neutral-200 pt-4">
            {scanState.data.match ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  {scanState.data.match.matchType === "different_colorway" ? (
                    <>
                      <p className="text-sm font-semibold text-amber-800">
                        Same model, different colorway
                      </p>
                      <p className="text-xs text-neutral-600">
                        We have this model in a different colorway in our catalogue.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-semibold text-emerald-800">
                        Catalogue Match Found
                      </p>
                      <p className="text-xs text-neutral-600">
                        Match score: {Math.round(scanState.data.match.score * 100)}%
                      </p>
                    </>
                  )}
                </div>
                <Link
                  to={`/products/${scanState.data.match.productId}`}
                  className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-900"
                >
                  View Product
                </Link>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-neutral-600">
                  No exact match found in our catalogue yet.
                </p>
                <Link
                  to="/"
                  className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium"
                >
                  Browse Catalogue
                </Link>
              </div>
            )}

            <div className="space-y-3 rounded-lg bg-neutral-50 p-4">
              <div>
                <p className="text-sm font-semibold text-neutral-900">
                  Want a quotation for this item?
                </p>
                <p className="text-xs text-neutral-600">
                  {scanState.data.quotation.status === "QUOTED"
                    ? "View your price quote, QR code, and shareable summary."
                    : "Get a shareable quotation code and QR code for a manual quote from reelkix."}
                </p>
              </div>

              <PreferredSizeField
                id="scan-preferred-size"
                value={preferredSize}
                onChange={setPreferredSize}
                disabled={requestingQuote}
                hint="Some items are priced by size, so add yours before getting the quote."
              />

              {quoteError && (
                <p role="alert" className="text-sm text-rose-800">
                  {quoteError}
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={requestingQuote}
                  onClick={() => void handleGetQuotation(scanState.data.quotation.code)}
                  className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {requestingQuote ? "Requesting…" : "Get Quotation"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
