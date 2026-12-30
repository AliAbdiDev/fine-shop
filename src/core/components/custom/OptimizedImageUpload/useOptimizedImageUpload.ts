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

export const OPTIMIZATION_SKIPPED_MESSAGES: Record<
  SkippedReason,
  { readonly tone: OptimizationTone; readonly message: string }
> = {
  ALREADY_OPTIMIZED: {
    tone: "info",
    message: "این تصویر از قبل بهینه بود و بدون تغییر استفاده شد.",
  },
  ANIMATED_IMAGE: {
    tone: "info",
    message: "برای حفظ انیمیشن، فایل متحرک بدون تغییر استفاده شد.",
  },
  VECTOR_SVG: {
    tone: "info",
    message: "فایل SVG برداری است و بدون افت کیفیت حفظ شد.",
  },
  GENERATION_LOSS_GUARD: {
    tone: "info",
    message: "حجم تصویر بسیار کم بود؛ برای حفظ کیفیت، نسخه اصلی انتخاب شد.",
  },
  BLOAT_GUARD: {
    tone: "info",
    message: "نسخه اصلی کم‌حجم‌تر بود، بنابراین فایل اصلی حفظ شد.",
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
    message:
      "بهینه‌سازی خودکار در این مرورگر در دسترس نیست؛ فایل اصلی استفاده می‌شود.",
  },
  INVALID_INPUT: {
    tone: "warning",
    message: "فایل انتخاب‌شده معتبر نیست؛ لطفاً یک تصویر سالم انتخاب کنید.",
  },
  FILE_UNREADABLE: {
    tone: "warning",
    message:
      "خواندن اطلاعات تصویر برای بهینه‌سازی ممکن نشد؛ فایل اصلی استفاده می‌شود.",
  },
  INVALID_IMAGE: {
    tone: "warning",
    message: "ساختار تصویر قابل شناسایی نبود؛ فایل اصلی بررسی می‌شود.",
  },
  UNSUPPORTED_FORMAT: {
    tone: "info",
    message:
      "این فرمت تصویر پشتیبانی بهینه‌سازی ندارد؛ فایل اصلی بدون تغییر ارسال می‌شود.",
  },
  HEIC_UNSUPPORTED: {
    tone: "warning",
    message:
      "مرورگر شما از تبدیل فرمت HEIC پشتیبانی نمی‌کند؛ فایل اصلی استفاده می‌شود.",
  },
  IMAGE_TOO_LARGE: {
    tone: "warning",
    message:
      "ابعاد یا حجم تصویر بالاتر از سقف بهینه‌سازی است؛ فایل اصلی بررسی می‌شود.",
  },
  CSP_BLOCKED: {
    tone: "warning",
    message:
      "محدودیت امنیتی مرورگر اجازه بهینه‌سازی نداد؛ فایل اصلی استفاده می‌شود.",
  },
  WASM_DISABLED_LOCKDOWN: {
    tone: "info",
    message:
      "حالت امنیتی مرورگر پردازش پیشرفته را بسته است؛ فایل اصلی استفاده می‌شود.",
  },
  WORKER_FAILED: {
    tone: "warning",
    message:
      "پردازش پس‌زمینه دچار مشکل شد؛ فایل اصلی بدون تغییر استفاده می‌شود.",
  },
  TIMEOUT: {
    tone: "warning",
    message:
      "بهینه‌سازی بیش از حد طول کشید و متوقف شد؛ فایل اصلی استفاده می‌شود.",
  },
  ABORTED: {
    tone: "neutral",
    message: "بهینه‌سازی تصویر لغو شد.",
  },
  CIRCUIT_OPEN: {
    tone: "info",
    message:
      "بهینه‌سازی خودکار موقتاً متوقف است؛ فایل اصلی بدون تغییر استفاده می‌شود.",
  },
  OPTIMIZER_DISPOSED: {
    tone: "neutral",
    message: "عملیات بهینه‌سازی متوقف شد.",
  },
  DECODE_FAILED: {
    tone: "warning",
    message:
      "باز کردن تصویر برای فشرده‌سازی ناموفق بود؛ فایل اصلی استفاده می‌شود.",
  },
  ENCODE_FAILED: {
    tone: "warning",
    message:
      "ساخت نسخه بهینه‌شده ممکن نشد؛ فایل اصلی بدون تغییر استفاده می‌شود.",
  },
  SILENT_PNG_PREVENTED: {
    tone: "info",
    message:
      "برای جلوگیری از افزایش حجم در این مرورگر، فایل اصلی تصویر حفظ شد.",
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
    const savedPercent = formatOptimizationSavingsPercent(
      result.metrics.originalBytes,
      result.metrics.optimizedBytes,
    );
    const percentLabel = toPersianNum(savedPercent);

    if (result.metrics.usedJpegFallback) {
      return {
        phase: "optimized",
        tone: "success",
        message:
          savedPercent > 0
            ? `تصویر با فرمت JPEG بهینه‌سازی شد (${percentLabel}% کاهش حجم).`
            : "تصویر با فرمت JPEG آماده آپلود شد.",
      };
    }

    return {
      phase: "optimized",
      tone: "success",
      message:
        savedPercent > 0
          ? `تصویر بهینه‌سازی شد (${percentLabel}% کاهش حجم).`
          : "تصویر با موفقیت بهینه‌سازی شد.",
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
  /** Invoked whenever this slot starts or stops optimizing (including failures and unmount). */
  onOptimizingChange?: (isOptimizing: boolean) => void;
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
  onOptimizingChange,
}: UseOptimizedImageUploadProps) {
  const isMountedRef = React.useRef(true);
  const optimizerRef = React.useRef<ImageOptimizerInstance | null>(null);
  const abortControllerRef = React.useRef<AbortController | null>(null);
  const lastOriginalFileRef = React.useRef<File | null>(null);
  const onOptimizingChangeRef = React.useRef(onOptimizingChange);

  React.useEffect(() => {
    onOptimizingChangeRef.current = onOptimizingChange;
  }, [onOptimizingChange]);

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

  const [pendingObjectUrlEntry, setPendingObjectUrlEntry] = React.useState<{
    source: File;
    url: string;
  } | null>(null);

  // Manage pending preview object URL inside an effect so Strict Mode remounts
  // never retain a revoked blob URL.
  React.useEffect(() => {
    if (isNull(pendingPreviewFile) || typeof window === "undefined") {
      return;
    }

    const nextUrl = URL.createObjectURL(pendingPreviewFile);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPendingObjectUrlEntry({ source: pendingPreviewFile, url: nextUrl });

    return () => {
      URL.revokeObjectURL(nextUrl);
    };
  }, [pendingPreviewFile]);

  const pendingPreviewUrl =
    !isNull(pendingPreviewFile) &&
    pendingObjectUrlEntry?.source === pendingPreviewFile
      ? pendingObjectUrlEntry.url
      : null;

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

      let result: OptimizeResult;
      try {
        result = await instance.optimizeImage(file, {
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
      } catch {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        if (isMountedRef.current && !controller.signal.aborted) {
          setPendingPreviewFile(null);
          setOptimizationPhase("fallback");
          setOptimizationProgress(0);
          setOptimizationFeedback(null);
        }
        return;
      }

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

  React.useEffect(() => {
    onOptimizingChangeRef.current?.(isOptimizing);
  }, [isOptimizing]);

  React.useEffect(() => {
    return () => {
      onOptimizingChangeRef.current?.(false);
    };
  }, []);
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
