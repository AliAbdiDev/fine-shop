import { type Route } from "next";

import Link from "next/link";

import { isEmptyString, isString } from "@sindresorhus/is";
import { toast } from "sonner";

import { ROUTES } from "@/core/constants/misc";
import { CART_UX_COPY } from "@/core/contracts/cart";

const CART_ERROR_CODE_COPY: Record<string, string> = {
  CART_DISTINCT_LIMIT_EXCEEDED: CART_UX_COPY.CART_DISTINCT_LIMIT_EXCEEDED,
  CART_ITEM_UNAVAILABLE: CART_UX_COPY.CART_ITEM_UNAVAILABLE,
};

const CART_WARNING_CODE_COPY: Record<string, string> = {
  CART_ITEM_STOCK_CLAMPED: CART_UX_COPY.CART_ITEM_STOCK_CLAMPED,
  CART_MERGE_ITEM_SKIPPED: CART_UX_COPY.CART_MERGE_ITEM_SKIPPED,
  CART_MERGE_LIMIT_REACHED: CART_UX_COPY.CART_MERGE_LIMIT_REACHED,
};

const KNOWN_CART_ERROR_COPY = new Set<string>([
  CART_UX_COPY.CART_DISTINCT_LIMIT_EXCEEDED,
  CART_UX_COPY.CART_ITEM_UNAVAILABLE,
  CART_UX_COPY.NETWORK_ERROR,
]);

export function showAddToCartToast() {
  toast.success(CART_UX_COPY.CART_ITEM_ADDED, {
    duration: 6000,
    description: (
      <Link
        href={ROUTES.CART as Route}
        className="text-primary font-vazir-bold text-xs underline hover:opacity-80"
      >
        {CART_UX_COPY.CART_ITEM_ADDED_LINK}
      </Link>
    ),
  });
}

export function showCartErrorToast(codeOrMessage?: string) {
  let message: string = CART_UX_COPY.NETWORK_ERROR;

  if (isString(codeOrMessage) && !isEmptyString(codeOrMessage)) {
    if (Object.hasOwn(CART_ERROR_CODE_COPY, codeOrMessage)) {
      message = CART_ERROR_CODE_COPY[codeOrMessage];
    } else if (KNOWN_CART_ERROR_COPY.has(codeOrMessage)) {
      message = codeOrMessage;
    }
  }

  toast.error(message);
}

export function showCartWarningToast(codeOrMessage: string) {
  const message = Object.hasOwn(CART_WARNING_CODE_COPY, codeOrMessage)
    ? CART_WARNING_CODE_COPY[codeOrMessage]
    : codeOrMessage;

  toast.warning(message);
}
