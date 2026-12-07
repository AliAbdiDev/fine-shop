"use client";

import * as React from "react";

import { Camera, X, RefreshCw, Loader2 } from "lucide-react";

import {
  useImageUpload,
  type UseImageUploadProps,
} from "@/core/hooks/useUpload";
import { cn } from "@/core/utils/helpers";

interface ImageUploadProps extends UseImageUploadProps {
  id?: string;
  className?: string;
  isDisabled?: boolean;
  onRemove?: () => void;
  /** When provided, delegates removal to caller (e.g. confirmation dialog). */
  onRemoveRequest?: () => void;
}

export const ImageUpload: React.FC<ImageUploadProps> = ({
  id,
  className,
  isDisabled,
  onRemove,
  onRemoveRequest,
  ...hookProps
}) => {
  const accept = "image/*";
  const {
    inputRef,
    previewUrl,
    uploadState,
    progress,
    error,
    isDragging,
    title,
    handlers,
    dropzoneProps,
  } = useImageUpload({ accept, ...hookProps });

  const isLoading = uploadState === "uploading" || uploadState === "processing";

  return (
    <div
      {...dropzoneProps}
      onClick={isDisabled ? undefined : handlers.triggerPicker}
      title={title}
      className={cn(
        "group relative flex size-32 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed transition-colors duration-200 ease-in-out",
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
          {
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt="Preview"
              className="h-full w-full object-cover"
            />
          }

          {isLoading && (
            <div className="bg-background/80 text-foreground absolute inset-0 flex flex-col items-center justify-center backdrop-blur-sm">
              <Loader2 className="mb-1 animate-spin" size={20} />
              <span className="text-xs font-medium">{progress}%</span>
            </div>
          )}

          {error && !isLoading && (
            <div className="bg-destructive/90 text-destructive-foreground absolute inset-0 flex flex-col items-center justify-center p-2 text-center backdrop-blur-sm">
              <span className="line-clamp-4 text-xs leading-snug">
                {error}
              </span>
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
                handlers.handleRemove();
                onRemove?.();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 absolute top-1 right-1 rounded-full p-1"
              aria-label="حذف تصویر"
            >
              <X className="size-7 md:size-6" />
            </button>
          )}
        </>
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
