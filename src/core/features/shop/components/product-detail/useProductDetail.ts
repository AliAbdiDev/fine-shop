"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import useHashBackClose from "@/core/hooks/useHashBackCloset";
import { useCart } from "@/core/states/cart";
import { type EntityId, type Product } from "@/core/types/entities.types";
import { safeCalculateDiscountPercent } from "@/core/utils/calculate";
import { showAddToCartToast } from "@/core/utils/cart-toast";
import { isFile } from "@/core/utils/helpers";

export type ProcessedAttribute = {
    key: string;
    label: string;
    isColor: boolean;
    values: string[];
};

export type UseProductDetailOptions = {
    product: Product;
    onAddToCart?: (payload: {
        productId?: EntityId;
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

    const [selectedAttrs, setSelectedAttrs] = useState<Record<string, string>>(
        {},
    );
    const [quantity, setQuantity] = useState(1);
    const [justAdded, setJustAdded] = useState(false);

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
            const key =
                attr.key ||
                (attr as unknown as { name?: string }).name ||
                `attr-${idx}`;
            const label = (attr as unknown as { label?: string }).label || key;
            const isColor =
                (attr as unknown as { type?: string }).type === "color" ||
                key === "color" ||
                key === "رنگ";
            return { key, label, isColor, values: attr.values };
        });
    }, [product.attributeList]);

    const hasDiscount =
        product.discountedPrice != null &&
        product.discountedPrice < product.basePrice;
    const finalPrice = hasDiscount
        ? product.discountedPrice!
        : product.basePrice;
    const discountResult = hasDiscount
        ? safeCalculateDiscountPercent(product.basePrice, finalPrice)
        : null;
    const discountPercent = discountResult?.success ? discountResult.data : 0;

    const inStock = (product.isAvailable ?? true) && product.stock > 0;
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

    const incrementQuantity = useCallback(() => {
        setQuantity((q) => Math.min(Math.max(product.stock, 1), q + 1));
    }, [product.stock]);

    const decrementQuantity = useCallback(() => {
        setQuantity((q) => Math.max(1, q - 1));
    }, []);

    const handleAddToCart = useCallback(() => {
        if (!canAddToCart) return;

        if (onAddToCart) {
            onAddToCart({
                productId: product.id,
                quantity,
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

            const itemId = attrSuffix
                ? `${product.id}-${attrSuffix}`
                : String(product.id);

            addItem({
                id: itemId,
                productId: Number(product.id),
                name: product.name,
                image: imageUrl,
                basePrice: product.basePrice,
                discountedPrice: product.discountedPrice,
                quantity,
                attributes:
                    Object.keys(selectedAttrs).length > 0 ? selectedAttrs : undefined,
            });
        }

        showAddToCartToast();
        setJustAdded(true);
    }, [canAddToCart, onAddToCart, product, quantity, selectedAttrs, addItem]);

    useEffect(() => {
        if (!justAdded) return;
        const t = setTimeout(() => setJustAdded(false), 2000);
        return () => clearTimeout(t);
    }, [justAdded]);

    return {
        // state
        selectedAttrs,
        quantity,
        justAdded,
        lightboxIndex,
        isLightboxOpen,
        // computed
        allImages,
        slides,
        attributes,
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