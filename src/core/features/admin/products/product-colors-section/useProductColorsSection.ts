"use client";

import * as React from "react";

import { isUndefined } from "@sindresorhus/is";
import { useWatch } from "react-hook-form";

import { useFormApi } from "@/core/components/custom/SmartForm";
import {
    type ProductColorOption,
    type productSchema,
} from "@/core/contracts/product";
import { useColors } from "@/core/services/domains/products/products-queries";
import { type EntityId } from "@/core/types/entities.types";

import { dedupeColorList } from "./color-utils";

type VariantWithColor = { color?: EntityId | null };

function isColorUsedInVariants(
    variants: VariantWithColor[],
    colorId: EntityId,
): boolean {
    return variants.some((v) => v.color === colorId);
}

export function useProductColorsSection() {
    const form = useFormApi<typeof productSchema>();
    const { data, isPending } = useColors({ enabled: true });
    const colorsData = data?.data ?? [];

    const watchedColors = useWatch({ control: form.control, name: "colorList" });
    const currentColors = React.useMemo(
        () => watchedColors ?? [],
        [watchedColors],
    );

    const watchedVariants = useWatch({ control: form.control, name: "variants" });
    const variants = React.useMemo(
        () => watchedVariants ?? [],
        [watchedVariants],
    );

    const colorListError = form.formState.errors.colorList?.message;

    const isColorLocked = React.useCallback(
        (color: ProductColorOption) =>
            !isUndefined(color.id) && isColorUsedInVariants(variants, color.id),
        [variants],
    );

    const handleColorsChange = React.useCallback(
        (next: ProductColorOption[]) => {
            const uniqueNext = dedupeColorList(next);
            const removed = currentColors.filter(
                (c) => !uniqueNext.some((n) => n.value === c.value),
            );
            for (const color of removed) {
                if (isColorLocked(color)) return;
            }

            form.setValue("colorList", uniqueNext, {
                shouldDirty: true,
                shouldValidate: true,
            });
        },
        [currentColors, form, isColorLocked],
    );

    return {
        colorsData,
        isLoadingColors: isPending,
        currentColors,
        colorListError,
        isColorLocked,
        handleColorsChange,
    };
}