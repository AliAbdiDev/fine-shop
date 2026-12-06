import { type AppErrorCode } from "@/core/services/error-messages";

export type ContractErrorDetails =
    | Record<string, string | string[]>
    | string[]
    | null;

export interface ErrorEnvelope {
    error: {
        code: AppErrorCode;
        message: string | null;
        details: ContractErrorDetails;
    };
}
