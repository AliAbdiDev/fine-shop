import type { NextRequest, NextResponse } from 'next/server';

import {
    JSON_COOKIES,
    type CookieInput,
    type CookieMap,
    type CookieName,
    type TypedCookie,
} from './types';

function deserialize<N extends CookieName>(
    name: N,
    raw: string,
): CookieMap[N] | null {
    if (!JSON_COOKIES.has(name)) return raw as CookieMap[N];

    try {
        const parsed: unknown = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            return null;
        }
        return parsed as CookieMap[N];
    } catch {
        return null;
    }
}

function serialize(name: CookieName, value: unknown): string {
    return JSON_COOKIES.has(name) ? JSON.stringify(value) : String(value);
}

export function requestCookies(req: NextRequest) {
    return {
        get<N extends CookieName>(name: N): TypedCookie<N> | null {
            const cookie = req.cookies.get(name);
            if (!cookie) return null;

            const value = deserialize(name, cookie.value);
            if (value === null) return null;

            return { name, value };
        },

        value<N extends CookieName>(name: N): CookieMap[N] | null {
            const cookie = req.cookies.get(name);
            if (!cookie) return null;
            return deserialize(name, cookie.value);
        },

        has(name: CookieName): boolean {
            return req.cookies.has(name);
        },

        all(): TypedCookie[] {
            return req.cookies.getAll().flatMap(({ name, value }) => {
                const parsed = deserialize(name as CookieName, value);
                return parsed === null
                    ? []
                    : [{ name: name as CookieName, value: parsed }];
            });
        },
    };
}

export function responseCookies(res: NextResponse) {
    return {
        set<N extends CookieName>({ name, value, options }: CookieInput<N>): void {
            res.cookies.set(name, serialize(name, value), options);
        },
        delete(name: CookieName): void {
            res.cookies.delete(name);
        },
    };
}