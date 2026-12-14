import is, { isUndefined } from '@sindresorhus/is';

function warnSkippedKey(key: string): void {
    if (!isUndefined(console) && console.warn) {
        console.warn(
            `toNestedFormData: skipping key "${key}" — contains "[" or "]" ` +
            `which DRF bracket-notation would misparse.`,
        );
    }
}

function appendNested(fd: FormData, key: string, value: unknown): void {
    if (is.nullOrUndefined(value)) return;

    if (is.blob(value)) {
        fd.append(key, value);
        return;
    }

    if (is.date(value)) {
        fd.append(key, value.toISOString());
        return;
    }

    if (is.array(value)) {
        for (let i = 0; i < value.length; i++) {
            appendNested(fd, `${key}[${i}]`, value[i]);
        }
        return;
    }

    if (is.plainObject(value)) {
        for (const [k, v] of Object.entries(value)) {
            if (k.includes('[') || k.includes(']')) {
                warnSkippedKey(`${key}[${k}]`);
                continue;
            }
            appendNested(fd, `${key}[${k}]`, v);
        }
        return;
    }

    if (is.boolean(value)) {
        fd.append(key, value ? 'true' : 'false');
        return;
    }

    fd.append(key, String(value));
}

/**
 * Converts a plain object into a `FormData` using nested bracket notation,
 * compatible with Django/DRF parsers.
 *
 * - Arrays are serialized as `key[0]`, `key[1]`, ... (original indexes kept).
 * - Nested objects are serialized as `key[subkey]`.
 * - `File` / `Blob` values are appended as files.
 * - `Date` values are serialized as ISO strings.
 * - `boolean` values become `"true"` / `"false"`.
 * - `null` / `undefined` values are skipped.
 * - Keys containing `[` or `]` are skipped with a console warning
 *   (DRF would misparse them).
 * - Never throws; invalid root input returns an empty `FormData`.
 *
 * @example
 * const fd = toNestedFormData({
 *   title: "MacBook Pro",
 *   category: "laptops",
 *   images: [coverFile],
 *   isAvailable: true,
 *   variants: [
 *     {
 *       stock: 42,
 *       base_price: "39742492",
 *       discounted_price: "34615867",
 *       color: 2,
 *       attributes: { Memory: "96 GB", "Processor cores": "12 cores" },
 *     },
 *   ],
 * });
 *
 * // Resulting FormData entries:
 * // title=MacBook Pro
 * // category=laptops
 * // images[0]=<File>
 * // isAvailable=true
 * // variants[0][stock]=42
 * // variants[0][base_price]=39742492
 * // variants[0][discounted_price]=34615867
 * // variants[0][color]=2
 * // variants[0][attributes][Memory]=96 GB
 * // variants[0][attributes][Processor cores]=12 cores
 */
export function toNestedFormData(values: Record<string, unknown>): FormData {
    const fd = new FormData();

    if (!is.plainObject(values)) {
        return fd;
    }

    for (const [key, value] of Object.entries(values)) {
        if (key.includes('[') || key.includes(']')) {
            warnSkippedKey(key);
            continue;
        }
        appendNested(fd, key, value);
    }

    return fd;
}