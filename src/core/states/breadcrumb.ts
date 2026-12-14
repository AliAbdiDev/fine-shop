// stores/breadcrumb-store.ts
import { useEffect } from "react";

import { isString } from "@sindresorhus/is";
import { createSelectorHooks } from "auto-zustand-selectors-hook";
import { create } from "zustand";

import { type Route, ROUTES, type Routekeys } from "@/core/constants/misc";

export const ROUTE_LABELS: Partial<Record<Routekeys, string>> = {
    PRODUCTS: "محصولات",
    USERS: "کاربران",
    PANEL_PROFILE: 'پروفایل',
};

const buildInitialLabels = (): Record<string, string> => {
    const result: Record<string, string> = {};
    (Object.entries(ROUTES) as [Routekeys, string][]).forEach(([key, path]) => {
        const label = ROUTE_LABELS[key];
        if (label && isString(path)) result[path] = label;
    });
    return result;
};

export type BreadcrumbStore = {
    labels: Record<string, string>;
    setLabel: (path: Route, label: string) => () => void;
};

const useBreadcrumbStore = create<BreadcrumbStore>((set) => ({
    labels: buildInitialLabels(),

    setLabel: (path, label) => {
        set((s) => ({ labels: { ...s.labels, [path]: label } }))
        return () => set((s) => {
            const next = { ...s.labels };
            delete next[path];
            return { labels: next };
        })
    },


}));

export function useBreadcrumbLabel({ title, route }: { title: string, route: Route }) {
    const setLabel = useBreadCrumbSelector.useSetLabel();

    useEffect(
        () => setLabel(route, title),
        [setLabel, title, route],
    );
}

export const useBreadCrumbSelector = createSelectorHooks(useBreadcrumbStore)
