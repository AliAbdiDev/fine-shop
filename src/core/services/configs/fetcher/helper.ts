export const isPlainData = (v: unknown): v is Record<string, unknown> | unknown[] =>
    !!v &&
    typeof v === 'object' &&
    (Array.isArray(v) ||
        Object.getPrototypeOf(v) === Object.prototype ||
        Object.getPrototypeOf(v) === null);

/** Read custom `skipTransform` flag without mutating Axios's global module types. */
export const shouldTransform = (options: object): boolean =>
    !('skipTransform' in options && options.skipTransform === true);
