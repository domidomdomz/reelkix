import { useCallback, useEffect, useRef, useState } from "react";

export type FacingMode = "environment" | "user";
export type CameraStatus = "idle" | "starting" | "active" | "error";

export interface UseCameraResult {
  facingMode: FacingMode;
  status: CameraStatus;
  error: string | null;
  isSupported: boolean;
  stream: MediaStream | null;
  startCamera: (mode?: FacingMode) => Promise<void>;
  stopCamera: () => void;
  toggleFacingMode: () => Promise<void>;
  captureFrame: (video: HTMLVideoElement) => Promise<Blob>;
}

function stopMediaStream(stream: MediaStream | null): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    track.stop();
  }
}

export function useCamera(initialFacingMode: FacingMode = "environment"): UseCameraResult {
  const [facingMode, setFacingMode] = useState<FacingMode>(initialFacingMode);
  const [status, setStatus] = useState<CameraStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const mountedRef = useRef(true);

  const isSupported =
    typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);

  const stopCamera = useCallback(() => {
    stopMediaStream(streamRef.current);
    streamRef.current = null;
    if (mountedRef.current) {
      setStream(null);
      setStatus("idle");
      setError(null);
    }
  }, []);

  const startCamera = useCallback(
    async (mode?: FacingMode) => {
      const targetMode = mode ?? facingMode;

      if (!isSupported) {
        setError("Camera access is not supported in this browser. Use gallery upload instead.");
        setStatus("error");
        return;
      }

      stopMediaStream(streamRef.current);
      streamRef.current = null;
      setStream(null);
      setStatus("starting");
      setError(null);
      setFacingMode(targetMode);

      try {
        const nextStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: targetMode } },
          audio: false,
        });

        if (!mountedRef.current) {
          stopMediaStream(nextStream);
          return;
        }

        streamRef.current = nextStream;
        setStream(nextStream);
        setStatus("active");
      } catch (err: unknown) {
        if (!mountedRef.current) return;
        const message =
          err instanceof Error && err.name === "NotAllowedError"
            ? "Camera permission was denied. Please allow camera access or choose a photo from your gallery."
            : "Could not access camera. Please try choosing a photo from your gallery.";
        setError(message);
        setStatus("error");
      }
    },
    [facingMode, isSupported],
  );

  const toggleFacingMode = useCallback(async () => {
    const nextMode: FacingMode = facingMode === "environment" ? "user" : "environment";
    await startCamera(nextMode);
  }, [facingMode, startCamera]);

  const captureFrame = useCallback(async (video: HTMLVideoElement): Promise<Blob> => {
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (width <= 0 || height <= 0) {
      throw new Error("Camera feed is not ready yet.");
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not capture frame from camera.");
    }
    ctx.drawImage(video, 0, 0, width, height);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error("Failed to encode captured frame."));
          }
        },
        "image/jpeg",
        0.92,
      );
    });
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopMediaStream(streamRef.current);
      streamRef.current = null;
    };
  }, []);

  return {
    facingMode,
    status,
    error,
    isSupported,
    stream,
    startCamera,
    stopCamera,
    toggleFacingMode,
    captureFrame,
  };
}
