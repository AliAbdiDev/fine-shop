import { type AppErrorCode } from "@/core/services/error-messages";

export interface PaginatedResponse<T> {
  count: number;
  page: number;
  pageSize: number;
  totalPages: number;
  results: T[];
}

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
