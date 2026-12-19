/* eslint-disable react-hooks/refs */
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { type ProductDetailResponse } from "@/core/contracts/product";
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

/* ================================================================== */
/* useVariantSelection                                                */
/* ================================================================== */
type UseVariantSelectionArgs = {
    variants?: ProductDetailResponse["variants"];
    attributeList?: ProductDetailResponse["attributeList"];
};

function useVariantSelection({ variants, attributeList }: UseVariantSelectionArgs) {
    const defaultVariant = useMemo(() => pickDefaultVariant(variants), [variants]);

    const [selectedAttrs, setSelectedAttrs] = useState<Record<string, string>>(
        () => defaultVariant?.attributes ?? {},
    );

    const activeVariant = useMemo(
        () => findVariantByAttributes(variants, selectedAttrs),
        [variants, selectedAttrs],
    );

    const attributes = useMemo<ProcessedAttribute[]>(
        () => processAttributes(attributeList),
        [attributeList],
    );

    const allAttrsSelected = useMemo(
        () => attributes.every((a) => !!selectedAttrs[a.key]),
        [attributes, selectedAttrs],
    );

    const setAttribute = useCallback((key: string, value: string) => {
        setSelectedAttrs((s) => ({ ...s, [key]: value }));
    }, []);

    const reset = useCallback(() => {
        setSelectedAttrs(defaultVariant?.attributes ?? {});
    }, [defaultVariant]);

    return {
        selectedAttrs,
        activeVariant,
        defaultVariant,
        attributes,
        allAttrsSelected,
        setAttribute,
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
    purchaseVariant: ProductDetailResponse["variants"][number] | null;
    selectedAttrs: Record<string, string>;
    quantity: number;
    pricing: VariantPricing;
    canAdd: boolean;
    onAddToCart?: (payload: {
        productId?: EntityId;
        variantId?: EntityId;
        quantity: number;
        attributes: Record<string, string>;
    }) => void;
};

function useAddToCartAction({
    product,
    purchaseVariant,
    selectedAttrs,
    quantity,
    pricing,
    canAdd,
    onAddToCart,
}: UseAddToCartActionArgs) {
    const { addItem } = useCart();
    const [justAdded, setJustAdded] = useState(false);

    const handleAddToCart = useCallback(() => {
        if (!canAdd || pricing.basePrice == null) return;

        if (onAddToCart) {
            onAddToCart({
                productId: product.id,
                variantId: purchaseVariant?.id,
                quantity,
                attributes: selectedAttrs,
            });
        } else if (product.id != null) {
            const firstImage = Array.isArray(product.images)
                ? product.images[0]
                : undefined;
            const imageUrl =
                firstImage && !isFile(firstImage) ? firstImage.url : undefined;

            addItem({
                id: buildCartItemId(product.id, purchaseVariant, selectedAttrs),
                productId: product.id,
                variantId: purchaseVariant?.id,
                name: product.title,
                image: imageUrl,
                basePrice: pricing.basePrice,
                discountedPrice: pricing.discountedPrice ?? undefined,
                quantity,
                attributes:
                    Object.keys(selectedAttrs).length > 0 ? selectedAttrs : undefined,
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
    /* selection + attributes */
    const selection = useVariantSelection({
        variants: product.variants,
        attributeList: product.attributeList,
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
    const canAddToCart = inStock && selection.allAttrsSelected;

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
        : !selection.allAttrsSelected
            ? "ویژگی‌ها را انتخاب کنید"
            : "افزودن به سبد";
    const buttonLabel = cart.justAdded ? "به سبد اضافه شد" : ctaLabel;

    return {
        selection: {
            selectedAttrs: selection.selectedAttrs,
            attributes: selection.attributes,
            activeVariant: selection.activeVariant,
            allAttrsSelected: selection.allAttrsSelected,
            setAttribute: selection.setAttribute,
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