import type { WebPModule } from '@jsquash/webp/codec/enc/webp_enc.js';
import type { EncodeOptions } from '@jsquash/webp/meta.js';

declare module '@jsquash/webp/encode' {
  export interface WebpModuleOverrides {
    readonly noInitialRun?: boolean;
    readonly locateFile?:
      | ((path: string) => string)
      | ((path: string, prefix: string) => string);
    readonly onRuntimeInitialized?: () => void;
    readonly instantiateWasm?: (
      imports: WebAssembly.Imports,
      successCallback: (instance: WebAssembly.Instance) => void,
    ) => WebAssembly.Exports;
  }

  export function init(
    module: WebAssembly.Module,
    moduleOptionOverrides?: WebpModuleOverrides,
  ): Promise<WebPModule>;

  export function init(
    moduleOptionOverrides?: WebpModuleOverrides,
  ): Promise<WebPModule>;

  export default function encode(
    data: ImageData,
    options?: Partial<EncodeOptions>,
  ): Promise<ArrayBuffer>;
}
