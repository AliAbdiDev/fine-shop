import React from "react";

interface UseHashBackCloseOptions {
    open: boolean;
    onClose: () => void;
    hash?: string;
}

export default function useHashBackClose({
    open,
    onClose,
    hash = "#search",
}: UseHashBackCloseOptions) {
    const pushedRef = React.useRef(false);
    const onCloseRef = React.useRef(onClose);

    React.useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    React.useEffect(() => {
        if (typeof window === "undefined") return;

        if (open) {
            if (window.location.hash !== hash) {
                window.history.pushState(
                    { ...window.history.state, __overlayHash: hash },
                    "",
                    `${window.location.pathname}${window.location.search}${hash}`,
                );
                pushedRef.current = true;
            }
            return;
        }

        // وقتی پاپ‌اور بدون دکمه Back بسته شد (مثلاً Esc یا کلیک بیرون)
        if (pushedRef.current) {
            pushedRef.current = false;
            if (window.location.hash === hash) {
                window.history.back();
            }
        }
    }, [open, hash]);

    // ۲. بستن پاپ‌اور با زدن دکمه Back موبایل یا مرورگر
    React.useEffect(() => {
        if (!open || typeof window === "undefined") return;

        const handlePopState = () => {
            if (window.location.hash !== hash) {
                pushedRef.current = false;
                onCloseRef.current();
            }
        };

        window.addEventListener("popstate", handlePopState);
        return () => window.removeEventListener("popstate", handlePopState);
    }, [open, hash]);

    // ۳. بستن امن پیش از ناوبری (برای جلوگیری از تداخل history.back با router.push)
    const closeWithoutBack = React.useCallback(() => {
        if (typeof window !== "undefined" && pushedRef.current) {
            pushedRef.current = false;
            if (window.location.hash === hash) {
                window.history.replaceState(
                    window.history.state,
                    "",
                    `${window.location.pathname}${window.location.search}`,
                );
            }
        }
        onCloseRef.current();
    }, [hash]);

    return { closeWithoutBack };
}