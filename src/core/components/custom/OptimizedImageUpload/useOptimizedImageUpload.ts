"use client";

import * as React from "react";

import {
  isEmptyString,
  isNull,
  isUndefined,
} from "@sindresorhus/is";

import {
  useImageUpload,
  type UseImageUploadProps,
} from "@/core/hooks/useUpload";
import { toPersianNum } from "@/core/utils/helpers";

import {
  createImageOptimizer,
  type FallbackReason,
  type ImageOptimizerInstance,
  type OptimizeResult,
  type OptimizerConfig,
  type OptimizerOptions,
  type SkippedReason,
} from "@/lib/image-optimizer";

export type OptimizationPhase =
  | "idle"
  | "optimizing"
  | "optimized"
  | "skipped"
  | "fallback";

export type OptimizationTone = "neutral" | "info" | "success" | "warning";

export interface OptimizationUxFeedback {
  readonly phase: Exclude<OptimizationPhase, "idle" | "optimizing">;
  readonly tone: OptimizationTone;
  readonly message: string;
}

export const OPTIMIZING_MESSAGE = "در حال بهینه‌سازی تصویر...";

export const ORIGINAL_IMAGE_LOADED_MESSAGE =
  "تصویر با نسخه اصلی بارگذاری شد.";

export const OPTIMIZATION_SKIPPED_MESSAGES: Record<
  SkippedReason,
  { readonly tone: OptimizationTone; readonly message: string }
> = {
  ALREADY_OPTIMIZED: {
    tone: "info",
    message: ORIGINAL_IMAGE_LOADED_MESSAGE,
  },
  ANIMATED_IMAGE: {
    tone: "info",
    message: ORIGINAL_IMAGE_LOADED_MESSAGE,
  },
  VECTOR_SVG: {
    tone: "info",
    message: ORIGINAL_IMAGE_LOADED_MESSAGE,
  },
  GENERATION_LOSS_GUARD: {
    tone: "info",
    message: ORIGINAL_IMAGE_LOADED_MESSAGE,
  },
  BLOAT_GUARD: {
    tone: "info",
    message: ORIGINAL_IMAGE_LOADED_MESSAGE,
  },
};

export const SVG_NOT_ALLOWED_MESSAGE =
  "فرمت SVG پشتیبانی نمی‌شود؛ لطفاً تصویر JPG، PNG یا WebP انتخاب کنید.";

export const INVALID_IMAGE_CONTENT_MESSAGE =
  "محتوای فایل انتخاب‌شده یک تصویر معتبر نیست.";

export function isSvgFileHint(file: File): boolean {
  const fileType = file.type.toLowerCase().split(";")[0]?.trim() ?? "";
  const fileName = file.name.toLowerCase();
  return fileType === "image/svg+xml" || fileName.endsWith(".svg");
}

export function getPreUploadRejectionError(
  result: OptimizeResult,
): string | null {
  if (
    result.status === "skipped" &&
    (result.reason === "VECTOR_SVG" || result.inspection.format === "svg")
  ) {
    return SVG_NOT_ALLOWED_MESSAGE;
  }

  if (
    result.status === "fallback" &&
    (result.reason === "INVALID_IMAGE" || result.reason === "INVALID_INPUT")
  ) {
    return INVALID_IMAGE_CONTENT_MESSAGE;
  }

  return null;
}

export const OPTIMIZATION_FALLBACK_MESSAGES: Record<
  FallbackReason,
  { readonly tone: OptimizationTone; readonly message: string }
> = {
  RUNTIME_UNSUPPORTED: {
    tone: "info",
    message: ORIGINAL_IMAGE_LOADED_MESSAGE,
  },
  INVALID_INPUT: {
    tone: "info",
    message: ORIGINAL_IMAGE_LOADED_MESSAGE,
  },
  FILE_UNREADABLE: {
    tone: "info",
    message: ORIGINAL_IMAGE_LOADED_MESSAGE,
  },
  INVALID_IMAGE: {
    tone: "info",
    message: ORIGINAL_IMAGE_LOADED_MESSAGE,
  },
  UNSUPPORTED_FORMAT: {
    tone: "info",
    message: ORIGINAL_IMAGE_LOADED_MESSAGE,
  },
  HEIC_UNSUPPORTED: {
    tone: "info",
    message: ORIGINAL_IMAGE_LOADED_MESSAGE,
  },
  IMAGE_TOO_LARGE: {
    tone: "info",
    message: ORIGINAL_IMAGE_LOADED_MESSAGE,
  },
  CSP_BLOCKED: {
    tone: "info",
    message: ORIGINAL_IMAGE_LOADED_MESSAGE,
  },
  WASM_DISABLED_LOCKDOWN: {
    tone: "info",
    message: ORIGINAL_IMAGE_LOADED_MESSAGE,
  },
  WORKER_FAILED: {
    tone: "info",
    message: ORIGINAL_IMAGE_LOADED_MESSAGE,
  },
  TIMEOUT: {
    tone: "info",
    message: ORIGINAL_IMAGE_LOADED_MESSAGE,
  },
  ABORTED: {
    tone: "info",
    message: ORIGINAL_IMAGE_LOADED_MESSAGE,
  },
  CIRCUIT_OPEN: {
    tone: "info",
    message: ORIGINAL_IMAGE_LOADED_MESSAGE,
  },
  OPTIMIZER_DISPOSED: {
    tone: "info",
    message: ORIGINAL_IMAGE_LOADED_MESSAGE,
  },
  DECODE_FAILED: {
    tone: "info",
    message: ORIGINAL_IMAGE_LOADED_MESSAGE,
  },
  ENCODE_FAILED: {
    tone: "info",
    message: ORIGINAL_IMAGE_LOADED_MESSAGE,
  },
  SILENT_PNG_PREVENTED: {
    tone: "info",
    message: ORIGINAL_IMAGE_LOADED_MESSAGE,
  },
};

export function formatOptimizationSavingsPercent(
  originalBytes: number,
  optimizedBytes: number,
): number {
  if (originalBytes <= 0 || optimizedBytes >= originalBytes) return 0;
  return Math.max(
    1,
    Math.round(((originalBytes - optimizedBytes) / originalBytes) * 100),
  );
}

export function getOptimizationUxFeedback(
  result: OptimizeResult,
): OptimizationUxFeedback {
  if (result.status === "optimized") {
    return {
      phase: "optimized",
      tone: "success",
      message: "",
    };
  }

  if (result.status === "skipped") {
    const entry = OPTIMIZATION_SKIPPED_MESSAGES[result.reason];
    return {
      phase: "skipped",
      tone: entry.tone,
      message: entry.message,
    };
  }

  const entry = OPTIMIZATION_FALLBACK_MESSAGES[result.reason];
  return {
    phase: "fallback",
    tone: entry.tone,
    message: entry.message,
  };
}

export function shouldOptimizeSelectedFile(
  file: File,
  accept: string,
): boolean {
  const fileType = file.type.toLowerCase();

  // Unknown MIME types (common in Android WebViews) are inspected via magic bytes.
  if (isEmptyString(fileType)) {
    return true;
  }

  if (!accept || accept === "*/*") {
    return fileType.startsWith("image/");
  }

  const acceptedTypes = accept.split(",").map((t) => t.trim().toLowerCase());
  const fileName = file.name.toLowerCase();

  const matchesAccept = acceptedTypes.some((type) => {
    if (type.startsWith(".")) return fileName.endsWith(type);
    if (type.endsWith("/*")) return fileType.startsWith(type.slice(0, -2));
    return fileType === type;
  });

  return matchesAccept && fileType.startsWith("image/");
}

export interface UseOptimizedImageUploadProps
  extends UseImageUploadProps,
    Pick<
      OptimizerOptions,
      | "preset"
      | "maxDimension"
      | "quality"
      | "stripMetadata"
      | "allowJpegFallback"
      | "maxInputBytes"
      | "maxDecodeDimension"
      | "maxDecodePixels"
      | "maxAspectRatio"
      | "timeoutMs"
      | "wasmUrl"
      | "wasmSimdUrl"
      | "loadWasm"
    > {
  /** Disable client-side optimization while preserving useImageUpload behavior. */
  disableOptimization?: boolean;
  /** Optional circuit-breaker tuning passed to createImageOptimizer. */
  optimizerConfig?: Pick<OptimizerConfig, "failureThreshold" | "cooldownMs">;
  /** Invoked once optimization settles with both raw metrics and localized UX copy. */
  onOptimizationComplete?: (
    result: OptimizeResult,
    feedback: OptimizationUxFeedback,
  ) => void;
}

export function useOptimizedImageUpload({
  value,
  onChange,
  onUpload,
  accept = "image/*",
  maxSize,
  disabled = false,
  preset = "product",
  maxDimension,
  quality,
  stripMetadata,
  allowJpegFallback,
  maxInputBytes,
  maxDecodeDimension,
  maxDecodePixels,
  maxAspectRatio,
  timeoutMs,
  wasmUrl,
  wasmSimdUrl,
  loadWasm,
  disableOptimization = false,
  optimizerConfig,
  onOptimizationComplete,
}: UseOptimizedImageUploadProps) {
  const isMountedRef = React.useRef(true);
  const optimizerRef = React.useRef<ImageOptimizerInstance | null>(null);
  const abortControllerRef = React.useRef<AbortController | null>(null);
  const lastOriginalFileRef = React.useRef<File | null>(null);

  const [optimizationPhase, setOptimizationPhase] =
    React.useState<OptimizationPhase>("idle");
  const [optimizationProgress, setOptimizationProgress] = React.useState(0);
  const [optimizationResult, setOptimizationResult] =
    React.useState<OptimizeResult | null>(null);
  const [optimizationFeedback, setOptimizationFeedback] =
    React.useState<OptimizationUxFeedback | null>(null);
  const [rejectionError, setRejectionError] = React.useState<string | null>(
    null,
  );
  const [pendingPreviewFile, setPendingPreviewFile] =
    React.useState<File | null>(null);

  const failureThreshold = optimizerConfig?.failureThreshold;
  const cooldownMs = optimizerConfig?.cooldownMs;

  React.useEffect(() => {
    isMountedRef.current = true;
    const instance = createImageOptimizer({
      preset,
      timeoutMs,
      wasmUrl,
      wasmSimdUrl,
      loadWasm,
      failureThreshold,
      cooldownMs,
    });
    optimizerRef.current = instance;

    return () => {
      isMountedRef.current = false;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      instance.dispose();
      if (optimizerRef.current === instance) {
        optimizerRef.current = null;
      }
    };
  }, [preset, timeoutMs, wasmUrl, wasmSimdUrl, loadWasm, failureThreshold, cooldownMs]);

  const upload = useImageUpload({
    value,
    onChange,
    onUpload,
    accept,
    maxSize,
    disabled,
  });

  const pendingPreviewUrl = React.useMemo(() => {
    if (isNull(pendingPreviewFile) || typeof window === "undefined") {
      return null;
    }
    return URL.createObjectURL(pendingPreviewFile);
  }, [pendingPreviewFile]);

  React.useEffect(() => {
    return () => {
      if (!isNull(pendingPreviewUrl)) {
        URL.revokeObjectURL(pendingPreviewUrl);
      }
    };
  }, [pendingPreviewUrl]);

  const resetOptimizationState = React.useCallback(() => {
    setOptimizationPhase("idle");
    setOptimizationProgress(0);
    setOptimizationResult(null);
    setOptimizationFeedback(null);
    setRejectionError(null);
    setPendingPreviewFile(null);
  }, []);

  const cancelInFlightOptimization = React.useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  }, []);

  const processFileWithOptimization = React.useCallback(
    async (file: File) => {
      cancelInFlightOptimization();
      lastOriginalFileRef.current = file;
      setRejectionError(null);

      // Reject SVG files immediately (both MIME and extension hints).
      if (isSvgFileHint(file)) {
        const feedback: OptimizationUxFeedback = {
          phase: "skipped",
          tone: "warning",
          message: SVG_NOT_ALLOWED_MESSAGE,
        };
        setPendingPreviewFile(null);
        setOptimizationPhase("skipped");
        setOptimizationProgress(0);
        setOptimizationResult(null);
        setOptimizationFeedback(feedback);
        setRejectionError(SVG_NOT_ALLOWED_MESSAGE);
        return;
      }

      if (disableOptimization || !shouldOptimizeSelectedFile(file, accept)) {
        resetOptimizationState();
        await upload.handlers.processFile(file);
        return;
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;

      setPendingPreviewFile(file);
      setOptimizationPhase("optimizing");
      setOptimizationProgress(0);
      setOptimizationResult(null);
      setOptimizationFeedback(null);

      let instance = optimizerRef.current;
      if (isNull(instance) || instance.isDisposed()) {
        instance = createImageOptimizer({
          preset,
          timeoutMs,
          wasmUrl,
          wasmSimdUrl,
          loadWasm,
          failureThreshold,
          cooldownMs,
        });
        optimizerRef.current = instance;
      }

      const result = await instance.optimizeImage(file, {
        preset,
        maxDimension,
        quality,
        stripMetadata,
        allowJpegFallback,
        maxInputBytes,
        maxDecodeDimension,
        maxDecodePixels,
        maxAspectRatio,
        timeoutMs,
        wasmUrl,
        wasmSimdUrl,
        loadWasm,
        signal: controller.signal,
        onProgress: (percent) => {
          if (isMountedRef.current && !controller.signal.aborted) {
            setOptimizationProgress(Math.min(100, Math.max(0, percent)));
          }
        },
      });

      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }

      if (!isMountedRef.current || controller.signal.aborted) {
        return;
      }

      if (
        result.status === "fallback" &&
        (result.reason === "ABORTED" || result.reason === "OPTIMIZER_DISPOSED")
      ) {
        return;
      }

      const feedback = getOptimizationUxFeedback(result);
      const preUploadError = getPreUploadRejectionError(result);

      setPendingPreviewFile(null);
      setOptimizationProgress(100);
      setOptimizationResult(result);

      if (!isNull(preUploadError)) {
        const rejectionFeedback: OptimizationUxFeedback = {
          phase: result.status === "skipped" ? "skipped" : "fallback",
          tone: "warning",
          message: preUploadError,
        };
        setOptimizationFeedback(rejectionFeedback);
        setOptimizationPhase(result.status);
        setRejectionError(preUploadError);
        onOptimizationComplete?.(result, rejectionFeedback);
        return;
      }

      setRejectionError(null);
      setOptimizationFeedback(feedback);
      setOptimizationPhase(result.status);

      onOptimizationComplete?.(result, feedback);

      // Run upload validation (accept + maxSize) against the optimized or fallback file.
      await upload.handlers.processFile(result.file);
    },
    [
      accept,
      allowJpegFallback,
      cancelInFlightOptimization,
      cooldownMs,
      disableOptimization,
      failureThreshold,
      loadWasm,
      maxAspectRatio,
      maxDecodeDimension,
      maxDecodePixels,
      maxDimension,
      maxInputBytes,
      onOptimizationComplete,
      preset,
      quality,
      resetOptimizationState,
      stripMetadata,
      timeoutMs,
      upload.handlers,
      wasmSimdUrl,
      wasmUrl,
    ],
  );

  const handleFileChange = React.useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const selectedFile = event.target.files?.[0];
      if (event.target) event.target.value = "";
      if (!selectedFile) return;
      void processFileWithOptimization(selectedFile);
    },
    [processFileWithOptimization],
  );

  const handleRemove = React.useCallback(
    (e?: React.MouseEvent) => {
      cancelInFlightOptimization();
      lastOriginalFileRef.current = null;
      resetOptimizationState();
      upload.handlers.handleRemove(e);
    },
    [cancelInFlightOptimization, resetOptimizationState, upload.handlers],
  );

  const handleRetry = React.useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      const fileToRetry = lastOriginalFileRef.current;
      if (!isNull(fileToRetry)) {
        void processFileWithOptimization(fileToRetry);
        return;
      }
      upload.handlers.handleRetry(e);
    },
    [processFileWithOptimization, upload.handlers],
  );

  const handleDrop = React.useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      upload.dropzoneProps.onDragLeave(e);
      if (disabled) return;
      const droppedFile = e.dataTransfer.files?.[0];
      if (droppedFile) {
        void processFileWithOptimization(droppedFile);
      }
    },
    [disabled, processFileWithOptimization, upload.dropzoneProps],
  );

  const isOptimizing = optimizationPhase === "optimizing";
  const effectiveError = rejectionError ?? upload.error;
  const uploadState = isOptimizing
    ? "processing"
    : !isNull(rejectionError)
      ? "error"
      : upload.uploadState;
  const progress = isOptimizing ? optimizationProgress : upload.progress;
  const previewUrl = isOptimizing
    ? (pendingPreviewUrl ?? upload.previewUrl)
    : upload.previewUrl;

  const description = React.useMemo(() => {
    if (effectiveError) return effectiveError;
    if (isOptimizing) {
      return optimizationProgress > 0
        ? `در حال بهینه‌سازی تصویر... ${toPersianNum(optimizationProgress)}%`
        : "در حال بهینه‌سازی تصویر...";
    }
    if (!isUndefined(optimizationFeedback?.message) && optimizationFeedback) {
      return optimizationFeedback.message;
    }
    return upload.description;
  }, [
    effectiveError,
    isOptimizing,
    optimizationFeedback,
    optimizationProgress,
    upload.description,
  ]);

  return {
    ...upload,
    error: effectiveError,
    previewUrl,
    uploadState,
    progress,
    description,
    isOptimizing,
    optimizationPhase,
    optimizationProgress,
    optimizationResult,
    optimizationFeedback,
    handlers: {
      ...upload.handlers,
      handleFileChange,
      handleRemove,
      handleRetry,
      cancelOptimization: cancelInFlightOptimization,
      processFile: processFileWithOptimization,
    },
    dropzoneProps: {
      ...upload.dropzoneProps,
      onDrop: handleDrop,
    },
  };
}
