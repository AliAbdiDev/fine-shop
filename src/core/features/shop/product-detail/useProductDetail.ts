"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import useHashBackClose from "@/core/hooks/useHashBackCloset";
import { useCart } from "@/core/states/cart";
import {
    type EntityId,
    type ProductAttributeValue,
    type ProductDetail,
    type ProductVariant,
} from "@/core/types/entities.types";
import { safeCalculateDiscountPercent } from "@/core/utils/calculate";
import { showAddToCartToast } from "@/core/utils/cart-toast";
import { isFile } from "@/core/utils/helpers";

export type ProcessedAttribute = {
    key: string;
    label: string;
    isColor: boolean;
    values: ProductAttributeValue[];
};

export type UseProductDetailOptions = {
    product: ProductDetail;
    onAddToCart?: (payload: {
        productId?: EntityId;
        variantId?: EntityId;
        quantity: number;
        attributes: Record<string, string>;
    }) => void;
};

const LIGHTBOX_HASH = "#image";

export function useProductDetail({
    product,
    onAddToCart,
}: UseProductDetailOptions) {
    const { addItem } = useCart();

    const defaultVariant = useMemo(
        () =>
            product.variants?.find((v) => v.stock > 0) ??
            product.variants?.[0] ??
            null,
        [product.variants],
    );

    const [prevProductId, setPrevProductId] = useState(product.id);
    const [selectedAttrs, setSelectedAttrs] = useState<Record<string, string>>(
        () => defaultVariant?.attributes ?? {},
    );
    const [quantity, setQuantity] = useState(1);
    const [justAdded, setJustAdded] = useState(false);

    if (product.id !== prevProductId) {
        setPrevProductId(product.id);
        setSelectedAttrs(defaultVariant?.attributes ?? {});
        setQuantity(1);
    }

    /* ------------------- Lightbox (state-based, نه URL) ------------------- */
    // -1 یعنی بسته. عدد >= 0 یعنی باز و روی همان ایندکس.
    const [lightboxIndex, setLightboxIndex] = useState(-1);
    const isLightboxOpen = lightboxIndex >= 0;

    const closeLightbox = useCallback(() => setLightboxIndex(-1), []);

    // مدیریت Back مرورگر/موبایل + پاک‌سازی امن history
    useHashBackClose({
        open: isLightboxOpen,
        onClose: closeLightbox,
        hash: LIGHTBOX_HASH,
    });

    const openLightbox = useCallback(
        (index: number) => setLightboxIndex(index),
        [],
    );

    const handleSlideChange = useCallback(
        ({ index }: { index: number }) => setLightboxIndex(index),
        [],
    );

    /* ----------------------------- Computed ----------------------------- */
    const allImages = useMemo(() => {
        if (!product?.images) return [];
        if (Array.isArray(product.images)) {
            return product.images
                .map((img) =>
                    typeof img === "object" && img && "url" in img ? img.url : "",
                )
                .filter(Boolean);
        }
        const legacy = product.images as unknown as {
            main?: string;
            gallery?: string[];
        };
        return [legacy?.main, ...(legacy?.gallery ?? [])].filter(
            Boolean,
        ) as string[];
    }, [product]);

    const slides = useMemo(() => allImages.map((src) => ({ src })), [allImages]);

    const attributes = useMemo<ProcessedAttribute[]>(() => {
        if (!product?.attributeList) return [];
        return product.attributeList.map((attr, idx) => {
            const key = attr.key || `attr-${idx}`;
            const label = attr.label || key;
            const isColor =
                key.toLowerCase() === "color" ||
                key === "رنگ" ||
                label.toLowerCase() === "color";
            return { key, label, isColor, values: attr.values ?? [] };
        });
    }, [product.attributeList]);

    const activeVariant = useMemo<ProductVariant | null>(() => {
        if (!product.variants?.length) return null;
        return (
            product.variants.find((variant) =>
                Object.entries(selectedAttrs).every(
                    ([k, v]) => variant.attributes?.[k] === v,
                ),
            ) ?? null
        );
    }, [product.variants, selectedAttrs]);

    const displayVariant = activeVariant ?? defaultVariant;
    const basePrice = displayVariant?.basePrice ?? null;
    const discountedPrice = displayVariant?.discountedPrice ?? null;
    const hasBasePrice = basePrice != null && basePrice > 0;
    const hasDiscount =
        hasBasePrice &&
        discountedPrice != null &&
        discountedPrice > 0 &&
        discountedPrice < basePrice;
    const finalPrice = hasDiscount ? discountedPrice : basePrice;
    const discountResult =
        hasDiscount && basePrice != null && finalPrice != null
            ? safeCalculateDiscountPercent(basePrice, finalPrice)
            : null;
    const discountPercent = discountResult?.success ? discountResult.data : 0;

    const stock = activeVariant ? activeVariant.stock : 0;
    const inStock =
        product.isAvailable && activeVariant != null && stock > 0 && hasBasePrice;
    const allAttrsSelected = attributes.every(
        (attr) => !!selectedAttrs[attr.key],
    );
    const canAddToCart = inStock && allAttrsSelected;

    const ctaLabel = !inStock
        ? "ناموجود"
        : !allAttrsSelected
            ? "ویژگی‌ها را انتخاب کنید"
            : "افزودن به سبد";
    const buttonLabel = justAdded ? "به سبد اضافه شد" : ctaLabel;

    /* ------------------------------ Actions ----------------------------- */
    const setAttribute = useCallback((key: string, value: string) => {
        setSelectedAttrs((s) => ({ ...s, [key]: value }));
    }, []);

    const safeQuantity = stock > 0 ? Math.min(quantity, stock) : 1;

    const incrementQuantity = useCallback(() => {
        setQuantity((q) => Math.min(Math.max(stock, 1), q + 1));
    }, [stock]);

    const decrementQuantity = useCallback(() => {
        setQuantity((q) => Math.max(1, q - 1));
    }, []);

    const handleAddToCart = useCallback(() => {
        if (!canAddToCart || basePrice == null) return;

        if (onAddToCart) {
            onAddToCart({
                productId: product.id,
                variantId: activeVariant?.id,
                quantity: safeQuantity,
                attributes: selectedAttrs,
            });
        } else if (product.id != null) {
            const firstImage = product.images?.[0];
            const imageUrl =
                firstImage && !isFile(firstImage) ? firstImage.url : undefined;

            const attrSuffix = Object.entries(selectedAttrs)
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([k, v]) => `${k}:${v}`)
                .join("-");

            const itemId = activeVariant
                ? `${product.id}-v${activeVariant.id}`
                : attrSuffix
                    ? `${product.id}-${attrSuffix}`
                    : String(product.id);

            addItem({
                id: itemId,
                productId: product.id,
                variantId: activeVariant?.id,
                name: product.title,
                image: imageUrl,
                basePrice,
                discountedPrice: discountedPrice ?? undefined,
                quantity: safeQuantity,
                attributes:
                    Object.keys(selectedAttrs).length > 0 ? selectedAttrs : undefined,
            });
        }

        showAddToCartToast();
        setJustAdded(true);
    }, [
        canAddToCart,
        basePrice,
        discountedPrice,
        onAddToCart,
        product,
        activeVariant,
        safeQuantity,
        selectedAttrs,
        addItem,
    ]);

    useEffect(() => {
        if (!justAdded) return;
        const t = setTimeout(() => setJustAdded(false), 2000);
        return () => clearTimeout(t);
    }, [justAdded]);

    return {
        // state
        selectedAttrs,
        quantity: safeQuantity,
        justAdded,
        lightboxIndex,
        isLightboxOpen,
        // computed
        allImages,
        slides,
        attributes,
        activeVariant,
        basePrice,
        stock,
        hasDiscount,
        discountPercent,
        finalPrice,
        inStock,
        allAttrsSelected,
        canAddToCart,
        ctaLabel,
        buttonLabel,
        // actions
        setAttribute,
        incrementQuantity,
        decrementQuantity,
        handleAddToCart,
        openLightbox,
        closeLightbox,
        handleSlideChange,
    };
}