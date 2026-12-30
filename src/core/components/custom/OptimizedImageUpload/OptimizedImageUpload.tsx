"use client";

import * as React from "react";

import { cn } from "cn";
import { Camera, Loader2, RefreshCw, X } from "lucide-react";

import { toPersianNum } from "@/core/utils/helpers";

import {
  useOptimizedImageUpload,
  type OptimizationUxFeedback,
  type UseOptimizedImageUploadProps,
} from "./useOptimizedImageUpload";
import { useWaveAnimationEnabled } from "./wave-animation";

export interface OptimizedImageUploadProps
  extends UseOptimizedImageUploadProps {
  id?: string;
  className?: string;
  isDisabled?: boolean;
  /** Disable the wave animation overlay even on high-end devices. */
  disableAnimation?: boolean;
  /** Optional removal callback invoked after clearing the slot. */
  onRemove?: () => void;
  /** When provided, delegates removal to caller (e.g. confirmation dialog). */
  onRemoveRequest?: () => void;
  /** Convenience callback receiving localized UX feedback once optimization finishes. */
  onOptimizationFeedback?: (feedback: OptimizationUxFeedback) => void;
  /** Called when the user removes an image so parent containers can clear stale feedback. */
  onRemoveFeedback?: () => void;
}

export const OptimizedImageUpload: React.FC<OptimizedImageUploadProps> = ({
  id,
  className,
  isDisabled,
  disableAnimation = false,
  onRemove,
  onRemoveRequest,
  onOptimizationFeedback,
  onRemoveFeedback,
  accept = "image/*",
  disabled,
  onOptimizationComplete,
  ...hookProps
}) => {
  const {
    inputRef,
    previewUrl,
    uploadState,
    progress,
    error,
    isDragging,
    isOptimizing,
    optimizationResult,
    title,
    handlers,
    dropzoneProps,
  } = useOptimizedImageUpload({
    ...hookProps,
    accept,
    disabled: isDisabled ?? disabled,
    onOptimizationComplete: (result, feedback) => {
      onOptimizationFeedback?.(feedback);
      onOptimizationComplete?.(result, feedback);
    },
  });

  const isLoading = uploadState === "uploading" || uploadState === "processing";
  const waveEnabled = useWaveAnimationEnabled({
    active: isOptimizing,
    disabled: disableAnimation,
    deviceTier: optimizationResult?.metrics.deviceTier ?? null,
  });

  const clampedProgress = Math.min(100, Math.max(0, progress));
  const progressLabel = `${isOptimizing ? "بهینه‌سازی" : "آپلود"} ${toPersianNum(clampedProgress)}%`;

  return (
    <div
      {...dropzoneProps}
      onClick={isDisabled ? undefined : handlers.triggerPicker}
      title={title}
      className={cn(
        "group relative isolate flex size-32 shrink-0 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed transition-colors duration-200 ease-in-out",
        "border-border hover:border-muted-foreground/50 hover:bg-accent/50",
        isDragging && !isDisabled && "border-primary bg-primary/10",
        error && "border-destructive bg-destructive/10",
        isDisabled &&
          "hover:border-border cursor-not-allowed opacity-50 hover:bg-transparent",
        className,
      )}
    >
      {previewUrl ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt="Preview"
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover"
          />

          {isLoading && (
            <div
              role="status"
              aria-live="polite"
              className="optimizer-wave-surface bg-background/78 text-foreground absolute inset-0 flex flex-col items-center justify-center gap-1.5 overflow-hidden p-2 text-center"
            >
              {waveEnabled && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 overflow-hidden"
                >
                  <div className="optimizer-wave-primary absolute inset-y-0 -inset-x-1/2" />
                  <div className="optimizer-wave-secondary absolute inset-y-0 -inset-x-1/2" />
                </div>
              )}

              <div className="relative z-10 flex flex-col items-center gap-1">
                <Loader2 className="animate-spin" size={20} />
                <span className="text-[11px] font-medium">{progressLabel}</span>
              </div>

              <div
                aria-hidden="true"
                className="bg-muted relative z-10 h-1 w-20 overflow-hidden rounded-full"
              >
                <div
                  className="bg-primary h-full w-full origin-right transition-transform duration-150 ease-out"
                  style={{ transform: `scaleX(${clampedProgress / 100})` }}
                />
              </div>
            </div>
          )}

          {error && !isLoading && (
            <div className="bg-destructive/90 text-destructive-foreground absolute inset-0 flex flex-col items-center justify-center p-2 text-center backdrop-blur-sm">
              <span className="line-clamp-4 text-xs leading-snug">{error}</span>
              <button
                type="button"
                onClick={handlers.handleRetry}
                className="bg-background/20 hover:bg-background/40 mt-1.5 flex items-center gap-1 rounded px-2 py-1 text-xs"
              >
                <RefreshCw size={12} />
                تلاش مجدد
              </button>
            </div>
          )}

          {!isLoading && !isDisabled && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (onRemoveRequest) {
                  onRemoveRequest();
                  return;
                }
                onRemoveFeedback?.();
                handlers.handleRemove();
                onRemove?.();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 absolute top-1 right-1 z-10 rounded-full p-1"
              aria-label="حذف تصویر"
            >
              <X className="size-7 tablet:size-6" />
            </button>
          )}
        </>
      ) : (
        <>
          {isLoading ? (
            <div
              role="status"
              aria-live="polite"
              className="optimizer-wave-surface relative flex h-full w-full flex-col items-center justify-center gap-1.5 overflow-hidden p-2 text-center"
            >
              {waveEnabled && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 overflow-hidden"
                >
                  <div className="optimizer-wave-primary absolute inset-y-0 -inset-x-1/2" />
                  <div className="optimizer-wave-secondary absolute inset-y-0 -inset-x-1/2" />
                </div>
              )}

              <div className="relative z-10 flex flex-col items-center gap-1">
                <Loader2 className="text-foreground animate-spin" size={22} />
                <span className="text-muted-foreground text-[11px] font-medium">
                  {progressLabel}
                </span>
              </div>
            </div>
          ) : error ? (
            <div className="bg-destructive/90 text-destructive-foreground absolute inset-0 flex flex-col items-center justify-center p-2 text-center">
              <span className="line-clamp-4 text-[11px] leading-snug">
                {error}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handlers.triggerPicker();
                }}
                className="bg-background/20 hover:bg-background/40 mt-1.5 rounded px-2 py-1 text-[11px]"
              >
                انتخاب تصویر
              </button>
            </div>
          ) : (
            <>
              <Camera
                size={28}
                className={cn(
                  "text-foreground mb-1.5",
                  isDisabled && "text-muted-foreground/50",
                )}
              />
              <span
                className={cn(
                  "text-muted-foreground text-xs font-medium",
                  isDisabled && "text-muted-foreground/50",
                )}
              >
                آپلود
              </span>
            </>
          )}
        </>
      )}

      <input
        id={id}
        type="file"
        ref={inputRef}
        accept={accept}
        aria-label="آپلود تصویر"
        onChange={handlers.handleFileChange}
        className="sr-only"
        disabled={isDisabled}
      />
    </div>
  );
};
