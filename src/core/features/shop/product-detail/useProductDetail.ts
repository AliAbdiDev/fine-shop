/* eslint-disable react-hooks/refs */
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
    type ProductColorResponse,
    type ProductDetailResponse,
} from "@/core/contracts/product";
import useHashBackClose from "@/core/hooks/useHashBackCloset";
import { useCart } from "@/core/states/cart";
import type { EntityId } from "@/core/types/entities.types";
import { showAddToCartToast } from "@/core/utils/cart-toast";
import { isFile } from "@/core/utils/helpers";

import {
    buildCartItemId,
    computeVariantPricing,
    findVariantByAttributes,
    normalizeProductImages,
    pickDefaultVariant,
    processAttributes,
    type ProcessedAttribute,
    type VariantPricing,
} from "./utils";

export type { ProcessedAttribute } from "./utils";

const LIGHTBOX_HASH = "#image";

type ProductVariant = ProductDetailResponse["variants"][number];

/* ================================================================== */
/* Helpers                                                            */
/* ================================================================== */
function useResetOnChange<T>(key: T, reset: () => void) {
    const ref = useRef(key);
    if (ref.current !== key) {
        ref.current = key;
        reset();
    }
}

function resolveDefaultColorValue(
    defaultVariant: ProductVariant | null | undefined,
    colorList?: ProductColorResponse[],
): string {
    if (defaultVariant?.color?.value) return defaultVariant.color.value;
    return colorList?.[0]?.value ?? "";
}

function findMatchingVariant(
    variants: ProductDetailResponse["variants"] | undefined,
    selectedAttrs: Record<string, string>,
    selectedColor: string,
    hasColorOptions: boolean,
): ProductVariant | null {
    if (!variants?.length) return null;

    if (!hasColorOptions || !selectedColor) {
        return findVariantByAttributes(variants, selectedAttrs);
    }

    const colorFiltered = variants.filter((v) => v.color?.value === selectedColor);
    if (!colorFiltered.length) return null;

    return findVariantByAttributes(colorFiltered, selectedAttrs);
}

/* ================================================================== */
/* useVariantSelection                                                */
/* ================================================================== */
type UseVariantSelectionArgs = {
    variants?: ProductDetailResponse["variants"];
    attributeList?: ProductDetailResponse["attributeList"];
    colorList?: ProductDetailResponse["colorList"];
};

function useVariantSelection({
    variants,
    attributeList,
    colorList,
}: UseVariantSelectionArgs) {
    const defaultVariant = useMemo(() => pickDefaultVariant(variants), [variants]);
    const colors = useMemo<ProductColorResponse[]>(
        () => colorList ?? [],
        [colorList],
    );
    const hasColorOptions = colors.length > 0;

    const [selectedAttrs, setSelectedAttrs] = useState<Record<string, string>>(
        () => defaultVariant?.attributes ?? {},
    );
    const [selectedColor, setSelectedColor] = useState<string>(() =>
        resolveDefaultColorValue(defaultVariant, colorList),
    );

    const activeVariant = useMemo(
        () =>
            findMatchingVariant(
                variants,
                selectedAttrs,
                selectedColor,
                hasColorOptions,
            ),
        [variants, selectedAttrs, selectedColor, hasColorOptions],
    );

    const activeColor = useMemo<ProductColorResponse | null>(() => {
        if (activeVariant?.color) return activeVariant.color;
        if (!selectedColor) return null;
        return colors.find((c) => c.value === selectedColor) ?? null;
    }, [activeVariant, colors, selectedColor]);

    const attributes = useMemo<ProcessedAttribute[]>(
        () => processAttributes(attributeList),
        [attributeList],
    );

    const allAttrsSelected = useMemo(
        () => attributes.every((a) => !!selectedAttrs[a.key]),
        [attributes, selectedAttrs],
    );

    const isColorSelected = !hasColorOptions || !!selectedColor;
    const allOptionsSelected = allAttrsSelected && isColorSelected;

    const setAttribute = useCallback((key: string, value: string) => {
        setSelectedAttrs((s) => ({ ...s, [key]: value }));
    }, []);

    const setColor = useCallback((value: string) => {
        setSelectedColor(value);
    }, []);

    const reset = useCallback(() => {
        setSelectedAttrs(defaultVariant?.attributes ?? {});
        setSelectedColor(resolveDefaultColorValue(defaultVariant, colorList));
    }, [defaultVariant, colorList]);

    return {
        selectedAttrs,
        selectedColor,
        activeColor,
        colors,
        hasColorOptions,
        activeVariant,
        defaultVariant,
        attributes,
        allAttrsSelected,
        allOptionsSelected,
        setAttribute,
        setColor,
        reset,
    };
}

/* ================================================================== */
/* useQuantity                                                        */
/* ================================================================== */
function useQuantity(stock: number) {
    const [raw, setRaw] = useState(1);
    const quantity = stock > 0 ? Math.min(raw, stock) : 1;

    const increment = useCallback(() => {
        setRaw((q) => Math.min(Math.max(stock, 1), q + 1));
    }, [stock]);

    const decrement = useCallback(() => setRaw((q) => Math.max(1, q - 1)), []);
    const reset = useCallback(() => setRaw(1), []);

    return { quantity, increment, decrement, reset };
}

/* ================================================================== */
/* useLightbox                                                        */
/* ================================================================== */
function useLightbox() {
    const [index, setIndex] = useState(-1);
    const isOpen = index >= 0;

    const close = useCallback(() => setIndex(-1), []);
    const openAt = useCallback((i: number) => setIndex(i), []);
    const onSlideChange = useCallback(
        ({ index }: { index: number }) => setIndex(index),
        [],
    );

    useHashBackClose({ open: isOpen, onClose: close, hash: LIGHTBOX_HASH });

    return { index, isOpen, openAt, close, onSlideChange };
}

/* ================================================================== */
/* useAddToCartAction                                                 */
/* ================================================================== */
type UseAddToCartActionArgs = {
    product: ProductDetailResponse;
    purchaseVariant: ProductVariant | null;
    selectedAttrs: Record<string, string>;
    selectedColor?: string;
    quantity: number;
    pricing: VariantPricing;
    canAdd: boolean;
    onAddToCart?: (payload: {
        productId?: EntityId;
        variantId?: EntityId;
        quantity: number;
        attributes: Record<string, string>;
        color?: string;
    }) => void;
};

function useAddToCartAction({
    product,
    purchaseVariant,
    selectedAttrs,
    selectedColor,
    quantity,
    pricing,
    canAdd,
    onAddToCart,
}: UseAddToCartActionArgs) {
    const { addItem } = useCart();
    const [justAdded, setJustAdded] = useState(false);

    const handleAddToCart = useCallback(() => {
        if (!canAdd || pricing.basePrice == null) return;

        const mergedAttrs = selectedColor
            ? { ...selectedAttrs, color: selectedColor }
            : selectedAttrs;

        if (onAddToCart) {
            onAddToCart({
                productId: product.id,
                variantId: purchaseVariant?.id,
                quantity,
                attributes: selectedAttrs,
                color: selectedColor || undefined,
            });
        } else if (product.id != null) {
            const firstImage = Array.isArray(product.images)
                ? product.images[0]
                : undefined;
            const imageUrl =
                firstImage && !isFile(firstImage) ? firstImage.url : undefined;

            addItem({
                id: buildCartItemId(product.id, purchaseVariant, mergedAttrs),
                productId: product.id,
                variantId: purchaseVariant?.id,
                name: product.title,
                image: imageUrl,
                basePrice: pricing.basePrice,
                discountedPrice: pricing.discountedPrice ?? undefined,
                quantity,
                attributes:
                    Object.keys(mergedAttrs).length > 0 ? mergedAttrs : undefined,
            });
        }

        showAddToCartToast();
        setJustAdded(true);
    }, [
        canAdd,
        pricing.basePrice,
        pricing.discountedPrice,
        onAddToCart,
        product,
        purchaseVariant,
        quantity,
        selectedAttrs,
        selectedColor,
        addItem,
    ]);

    useEffect(() => {
        if (!justAdded) return;
        const t = setTimeout(() => setJustAdded(false), 2000);
        return () => clearTimeout(t);
    }, [justAdded]);

    const reset = useCallback(() => setJustAdded(false), []);

    return { justAdded, handleAddToCart, reset };
}

/* ================================================================== */
/* useProductDetail (composition)                                     */
/* ================================================================== */
export type UseProductDetailOptions = {
    product: ProductDetailResponse;
    onAddToCart?: UseAddToCartActionArgs["onAddToCart"];
};

export function useProductDetail({
    product,
    onAddToCart,
}: UseProductDetailOptions) {
    /* selection + colors + attributes */
    const selection = useVariantSelection({
        variants: product.variants,
        attributeList: product.attributeList,
        colorList: product.colorList,
    });

    /* pricing: display variant (fallback allowed) */
    const pricingVariant = selection.activeVariant ?? selection.defaultVariant;
    const pricing = useMemo(
        () => computeVariantPricing(pricingVariant),
        [pricingVariant],
    );

    /* stock / availability: strictly requires a fully matched variant */
    const stock = selection.activeVariant?.stock ?? 0;
    const inStock =
        product.isAvailable &&
        selection.activeVariant != null &&
        stock > 0 &&
        pricing.hasBasePrice;
    const canAddToCart = inStock && selection.allOptionsSelected;

    /* quantity */
    const qty = useQuantity(stock);

    /* images + lightbox */
    const images = useMemo(
        () => normalizeProductImages(product.images),
        [product.images],
    );
    const slides = useMemo(() => images.map((src) => ({ src })), [images]);
    const lightbox = useLightbox();

    /* cart action */
    const cart = useAddToCartAction({
        product,
        purchaseVariant: selection.activeVariant,
        selectedAttrs: selection.selectedAttrs,
        selectedColor: selection.selectedColor,
        quantity: qty.quantity,
        pricing,
        canAdd: canAddToCart,
        onAddToCart,
    });

    /* reset everything when product changes (render-phase, safe in React 18) */
    useResetOnChange(product.id, () => {
        selection.reset();
        qty.reset();
        cart.reset();
        lightbox.close();
    });

    /* labels */
    const ctaLabel = !inStock
        ? "ناموجود"
        : !selection.allOptionsSelected
            ? "رنگ و ویژگی‌ها را انتخاب کنید"
            : "افزودن به سبد";
    const buttonLabel = cart.justAdded ? "به سبد اضافه شد" : ctaLabel;

    return {
        selection: {
            selectedAttrs: selection.selectedAttrs,
            attributes: selection.attributes,
            colors: selection.colors,
            selectedColor: selection.selectedColor,
            activeColor: selection.activeColor,
            hasColorOptions: selection.hasColorOptions,
            activeVariant: selection.activeVariant,
            allAttrsSelected: selection.allAttrsSelected,
            allOptionsSelected: selection.allOptionsSelected,
            setAttribute: selection.setAttribute,
            setColor: selection.setColor,
        },
        pricing: {
            basePrice: pricing.basePrice,
            finalPrice: pricing.finalPrice,
            hasDiscount: pricing.hasDiscount,
            discountPercent: pricing.discountPercent,
            stock,
            inStock,
            canAddToCart,
        },
        quantity: {
            quantity: qty.quantity,
            increment: qty.increment,
            decrement: qty.decrement,
        },
        media: {
            images,
            slides,
            ...lightbox,
        },
        cart: {
            justAdded: cart.justAdded,
            addToCart: cart.handleAddToCart,
        },
        cta: {
            ctaLabel,
            buttonLabel,
        },
    };
}