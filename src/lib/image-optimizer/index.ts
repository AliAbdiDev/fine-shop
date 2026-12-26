import { createFallbackInspection } from './core/binary-inspector';
import { createOptimizerEngine } from './core/optimizer-engine';
import { OPTIMIZER_PRESETS } from './core/presets';
import { createBrowserPorts } from './runtime/browser-ports';
import { isBrowserEnvironment } from './runtime/device-tier';

import type {
  BatchOptimizeOptions,
  CircuitBreakerSnapshot,
  CircuitBreakerState,
  ColorSpace,
  DeviceTier,
  EncodeMetrics,
  ExecutionPath,
  FallbackReason,
  ImageFormat,
  ImageInspection,
  ImageOptimizerInstance,
  OptimizationStrategy,
  OptimizeResult,
  OptimizerConfig,
  OptimizerOptions,
  OptimizerStatus,
  PresetConfig,
  PresetName,
  ProgressCallback,
  SkippedReason,
  WasmLoaderHook,
  WasmVariant,
} from './types';

let defaultOptimizerInstance: ImageOptimizerInstance | null = null;

function getDefaultOptimizer(): ImageOptimizerInstance {
  if (!defaultOptimizerInstance || defaultOptimizerInstance.isDisposed()) {
    defaultOptimizerInstance = createImageOptimizer();
  }
  return defaultOptimizerInstance;
}

export function createImageOptimizer(
  config?: OptimizerConfig,
): ImageOptimizerInstance {
  const defaultPorts = createBrowserPorts();
  const mergedPorts = config?.ports
    ? { ...defaultPorts, ...config.ports }
    : defaultPorts;
  return createOptimizerEngine(mergedPorts, config);
}

export async function optimizeImage(
  file: File,
  options?: OptimizerOptions,
): Promise<OptimizeResult> {
  return getDefaultOptimizer().optimizeImage(file, options);
}

export async function optimizeImages(
  files: readonly File[],
  options?: BatchOptimizeOptions,
): Promise<OptimizeResult[]> {
  return getDefaultOptimizer().optimizeImages(files, options);
}

export async function inspectImage(file: File): Promise<ImageInspection> {
  if (!isBrowserEnvironment()) {
    return createFallbackInspection(file, true);
  }
  return getDefaultOptimizer().inspectImage(file);
}

export { OPTIMIZER_PRESETS };

export type {
  BatchOptimizeOptions,
  CircuitBreakerSnapshot,
  CircuitBreakerState,
  ColorSpace,
  DeviceTier,
  EncodeMetrics,
  ExecutionPath,
  FallbackReason,
  ImageFormat,
  ImageInspection,
  ImageOptimizerInstance,
  OptimizationStrategy,
  OptimizeResult,
  OptimizerConfig,
  OptimizerOptions,
  OptimizerStatus,
  PresetConfig,
  PresetName,
  ProgressCallback,
  SkippedReason,
  WasmLoaderHook,
  WasmVariant,
};
