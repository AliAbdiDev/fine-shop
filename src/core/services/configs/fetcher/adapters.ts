import {
    type BackendErrorCode,
    ERROR_MESSAGES,
} from '@/core/services/error-messages';

import { isPlainData } from './helper';
import {
    type ApiError,
    type ApiErrorDetails,
    type PaginationMeta,
} from './types/client.types';
import {
    type ContractErrorDetails,
    type ErrorEnvelope,
} from './types/contract.types';

export interface AdapterOutput<T> {
    data: T;
    meta?: PaginationMeta;
}
export interface Paginated<T> {
    count: number;
    page: number;
    pageSize: number;
    totalPages: number;
    results: T[];
}
export type ResponseAdapter<TResponse> = (
    raw: unknown,
) => AdapterOutput<TResponse>;


/* -------------------------------------------------------------------------- */
/*                              Shape detection                               */
/* -------------------------------------------------------------------------- */

function isPaginated(v: unknown): v is Paginated<unknown> {
    return (
        isPlainData(v) &&
        !Array.isArray(v) &&
        typeof (v as { count?: unknown }).count === 'number' &&
        typeof (v as { page?: unknown }).page === 'number' &&
        typeof (v as { totalPages?: unknown }).totalPages === 'number' &&
        Array.isArray((v as { results?: unknown }).results)
    );
}

const isErrorEnvelope = (v: unknown): v is ErrorEnvelope =>
    isPlainData(v) &&
    !Array.isArray(v) &&
    'error' in v &&
    isPlainData(v.error);

const isBackendCode = (v: unknown): v is BackendErrorCode =>
    typeof v === 'string' && v in ERROR_MESSAGES;

/* -------------------------------------------------------------------------- */
/*                            contractToClient                                */
/* -------------------------------------------------------------------------- */

export type DefaultAdapter<TResponse = unknown> = (
    raw: unknown,
    params: unknown,
) => AdapterOutput<TResponse>;

/**
 * Default response transformer.
 * Unwraps `Paginated<T>` to `{ data: T[], meta }`.
 * Anything else passes through unchanged.
 */
export const contractToClient: DefaultAdapter = (raw) => {
    const payload = Array.isArray(raw) && raw.length === 1 ? raw[0] : raw;

    if (isPaginated(payload)) {
        const meta: PaginationMeta = {
            current: payload.page,
            next: payload.page < payload.totalPages ? payload.page + 1 : null,
            previous: payload.page > 1 ? payload.page - 1 : null,
            totalPages: payload.totalPages,
            rowCount: payload.count,
            size: payload.pageSize,
        };

        return { data: payload.results as never, meta };
    }

    return { data: payload as never };
};

/* -------------------------------------------------------------------------- */
/*                              errorToClient                                 */
/* -------------------------------------------------------------------------- */

function normalizeErrorDetails(
    details: ContractErrorDetails | undefined,
): ApiErrorDetails {
    if (!details) return null;

    if (Array.isArray(details)) {
        const list = details.map(String).filter(Boolean);
        return list.length > 0 ? { detail: list } : null;
    }

    if (!isPlainData(details)) return null;

    const normalized: Record<string, string[]> = {};
    for (const [key, value] of Object.entries(details)) {
        if (Array.isArray(value)) {
            const items = value.map(String).filter(Boolean);
            if (items.length > 0) normalized[key] = items;
        } else if (value != null && value !== '') {
            normalized[key] = [String(value)];
        }
    }

    return Object.keys(normalized).length > 0 ? normalized : null;
}

/** Normalize raw backend/transport errors into the client-facing `ApiError` shape. */
export function errorToClient(
    status: number,
    body: unknown,
    raw: unknown,
): ApiError {
    const envelope = isErrorEnvelope(body) ? body.error : null;

    return {
        code: isBackendCode(envelope?.code) ? envelope.code : null,
        message: envelope?.message ?? null,
        status,
        details: normalizeErrorDetails(envelope?.details),
        raw: body ?? String(raw),
    };
}