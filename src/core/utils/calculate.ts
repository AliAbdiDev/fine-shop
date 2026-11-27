export type RoundingMode = 'round' | 'floor' | 'ceil';

export interface DiscountOptions {
    /**
     * Number of decimal places in the output.
     * @default 0
     */
    readonly precision?: number;
    /**
     * Rounding strategy applied to the final price.
     * @default 'round'
     */
    readonly rounding?: RoundingMode;
}

export interface DiscountResult {
    /** Base price normalized to the configured precision */
    readonly originalPrice: number;
    /** Applied discount percentage (0 to 100) */
    readonly discountPercent: number;
    /** Exact deducted amount (`originalPrice - finalPrice`) */
    readonly discountAmount: number;
    /** Final payable price after discount */
    readonly finalPrice: number;
}

export interface PricePair {
    readonly originalPrice: number;
    readonly finalPrice: number;
}

export type SafeResult<T> =
    | { readonly success: true; readonly data: T }
    | { readonly success: false; readonly error: Error };

export const DEFAULT_DISCOUNT_OPTIONS: Required<DiscountOptions> = {
    precision: 0,
    rounding: 'round',
};

function roundWithPrecision(value: number, precision: number, mode: RoundingMode): number {
    const factor = 10 ** precision;
    const scaled = value * factor;
    const normalized = Math.abs(scaled) < 1e15 ? Number(scaled.toPrecision(15)) : scaled;
    const rounded = Math[mode](normalized) / factor;

    return rounded === 0 ? 0 : rounded;
}

function validateCommon(precision: number, rounding: RoundingMode): void {
    if (!Number.isInteger(precision) || precision < 0 || precision > 10) {
        throw new RangeError(`precision must be an integer between 0 and 10. Received: ${precision}`);
    }
    if (rounding !== 'round' && rounding !== 'floor' && rounding !== 'ceil') {
        throw new TypeError(`rounding must be 'round', 'floor', or 'ceil'. Received: ${String(rounding)}`);
    }
}

/**
 * Calculates the final price and discount amount from a base price and discount percentage.
 *
 * @throws {RangeError} When `price` is negative, `discountPercent` is outside `[0, 100]`, or `precision` is invalid.
 * @throws {TypeError} When `rounding` is not `'round'`, `'floor'`, or `'ceil'`.
 *
 * @example
 * calculateDiscount(450_000, 10);
 * // => { originalPrice: 450000, discountPercent: 10, discountAmount: 45000, finalPrice: 405000 }
 *
 * @example
 * calculateDiscount(19.99, 15, { precision: 2, rounding: 'floor' });
 * // => { originalPrice: 19.99, discountPercent: 15, discountAmount: 3, finalPrice: 16.99 }
 */
export function calculateDiscount(
    price: number,
    discountPercent: number,
    options?: DiscountOptions,
): DiscountResult {
    const precision = options?.precision ?? DEFAULT_DISCOUNT_OPTIONS.precision;
    const rounding = options?.rounding ?? DEFAULT_DISCOUNT_OPTIONS.rounding;

    if (!Number.isFinite(price) || price < 0) {
        throw new RangeError(`price must be a finite non-negative number. Received: ${price}`);
    }
    if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) {
        throw new RangeError(`discountPercent must be between 0 and 100. Received: ${discountPercent}`);
    }
    validateCommon(precision, rounding);

    const originalPrice = roundWithPrecision(price, precision, rounding);
    const normalizedPercent = discountPercent === 0 ? 0 : discountPercent;

    if (originalPrice === 0 || normalizedPercent === 0) {
        return {
            originalPrice,
            discountPercent: normalizedPercent,
            discountAmount: 0,
            finalPrice: originalPrice,
        };
    }

    const rawFinal = (originalPrice * (100 - normalizedPercent)) / 100;
    const finalPrice = roundWithPrecision(rawFinal, precision, rounding);
    const discountAmount = roundWithPrecision(originalPrice - finalPrice, precision, 'round');

    return {
        originalPrice,
        discountPercent: normalizedPercent,
        discountAmount,
        finalPrice,
    };
}

/**
 * Calculates the discount percentage from an original price and a final price.
 * Accepts either positional arguments or a named `{ originalPrice, finalPrice }` object.
 *
 * @throws {RangeError} When `originalPrice <= 0` or `finalPrice` is outside `[0, originalPrice]`.
 *
 * @example
 * calculateDiscountPercent(450_000, 405_000); // => 10
 * calculateDiscountPercent({ originalPrice: 450_000, finalPrice: 405_000 }); // => 10
 */
export function calculateDiscountPercent(
    originalPrice: number,
    finalPrice: number,
    options?: DiscountOptions,
): number;
export function calculateDiscountPercent(
    prices: PricePair,
    options?: DiscountOptions,
): number;
export function calculateDiscountPercent(
    originalOrPair: number | PricePair,
    finalOrOptions?: number | DiscountOptions,
    maybeOptions?: DiscountOptions,
): number {
    const isPair = typeof originalOrPair === 'object' && originalOrPair !== null;
    const originalPrice = isPair ? originalOrPair.originalPrice : originalOrPair;
    const finalPrice = isPair ? originalOrPair.finalPrice : (finalOrOptions as number);
    const options = isPair ? (finalOrOptions as DiscountOptions | undefined) : maybeOptions;

    const precision = options?.precision ?? DEFAULT_DISCOUNT_OPTIONS.precision;
    const rounding = options?.rounding ?? DEFAULT_DISCOUNT_OPTIONS.rounding;

    if (!Number.isFinite(originalPrice) || originalPrice <= 0) {
        throw new RangeError(`originalPrice must be a finite number greater than 0. Received: ${originalPrice}`);
    }
    if (!Number.isFinite(finalPrice) || finalPrice < 0 || finalPrice > originalPrice) {
        throw new RangeError(
            `finalPrice must be between 0 and originalPrice (${originalPrice}). Received: ${finalPrice}`,
        );
    }
    validateCommon(precision, rounding);

    if (finalPrice === originalPrice) return 0;

    const rawPercent = ((originalPrice - finalPrice) / originalPrice) * 100;
    return roundWithPrecision(rawPercent, precision, rounding);
}

/**
 * Non-throwing variant of `calculateDiscount` ideal for live form inputs and UI previews.
 *
 * @example
 * const res = safeCalculateDiscount(inputPrice, inputDiscount);
 * if (res.success) console.log(res.data.finalPrice);
 */
export function safeCalculateDiscount(
    price: number,
    discountPercent: number,
    options?: DiscountOptions,
): SafeResult<DiscountResult> {
    try {
        return { success: true, data: calculateDiscount(price, discountPercent, options) };
    } catch (err) {
        return { success: false, error: err instanceof Error ? err : new Error(String(err)) };
    }
}

/**
 * Non-throwing variant of `calculateDiscountPercent` ideal for live form inputs.
 */
export function safeCalculateDiscountPercent(
    originalPrice: number,
    finalPrice: number,
    options?: DiscountOptions,
): SafeResult<number>;
export function safeCalculateDiscountPercent(
    prices: PricePair,
    options?: DiscountOptions,
): SafeResult<number>;
export function safeCalculateDiscountPercent(
    originalOrPair: number | PricePair,
    finalOrOptions?: number | DiscountOptions,
    maybeOptions?: DiscountOptions,
): SafeResult<number> {
    try {
        const data =
            typeof originalOrPair === 'object' && originalOrPair !== null
                ? calculateDiscountPercent(originalOrPair, finalOrOptions as DiscountOptions | undefined)
                : calculateDiscountPercent(originalOrPair, finalOrOptions as number, maybeOptions);
        return { success: true, data };
    } catch (err) {
        return { success: false, error: err instanceof Error ? err : new Error(String(err)) };
    }
}