import { createSelectorHooks } from "auto-zustand-selectors-hook";
import { createStore } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { type EntityId } from "@/core/types/entities.types";

export interface CartItem {
  id: string;
  productId: EntityId;
  variantId?: EntityId;
  name: string;
  image?: string;
  basePrice: number;
  discountedPrice?: number;
  quantity: number;
  attributes?: Record<string, string>;
}

export interface CartState {
  items: CartItem[];
  isHydrated: boolean;
  addItem: (item: Omit<CartItem, "quantity"> & { quantity?: number }) => void;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
  setHydrated: (isHydrated: boolean) => void;
}


type MockCartItem = CartItem & { stock?: number };

export const MOCK_CART_ITEMS: MockCartItem[] = [
  {
    id: "mock-0",
    productId: 1,
    variantId: 2,
    name: "هدفون بی‌سیم سونی مدل WH-1000XM5",
    image: "https://picsum.photos/seed/headphones/400/400",
    basePrice: 18500000,
    discountedPrice: 15900000,
    quantity: 1,
    stock: 5,
    attributes: { رنگ: "مشکی", گارانتی: "۱۸ ماهه شرکتی" },
  },
  {
    id: "mock-1",
    productId: 2,
    variantId: 3,
    name: "ساعت هوشمند اپل واچ سری ۹ سایز ۴۵ میلی‌متر",
    image: "https://picsum.photos/seed/smartwatch/400/400",
    basePrice: 22000000,
    quantity: 2,
    stock: 2,
    attributes: { رنگ: "سرمه‌ای", جنس_بند: "سیلیکونی" },
  },
  {
    id: "mock-2",
    productId: 3,
    name: "کیبورد مکانیکی کی‌کرون مدل K2 V2",
    image: "https://picsum.photos/seed/keyboard/400/400",
    basePrice: 5400000,
    discountedPrice: 4860000,
    quantity: 1,
    stock: 12,
    attributes: { سوئیچ: "قهوه‌ای (Brown)", نورپردازی: "RGB" },
  },
  {
    id: "mock-3",
    productId: 4,
    variantId: 1,
    name: "ماوس بی‌سیم لاجیتک MX Master 3S",
    image: "https://picsum.photos/seed/mouse/400/400",
    basePrice: 4900000,
    discountedPrice: 4450000,
    quantity: 1,
    stock: 8,
    attributes: { رنگ: "گرافیتی", اتصال: "بلوتوث و دانگل" },
  },
  {
    id: "mock-4",
    productId: 5,
    variantId: 2,
    name: "لپ‌تاپ مک‌بوک ایر M3 سایز ۱۳ اینچ",
    image: "https://picsum.photos/seed/laptop/400/400",
    basePrice: 68000000,
    discountedPrice: 64900000,
    quantity: 1,
    stock: 3,
    attributes: { رنگ: "خاکستری فضایی", حافظه: "۲۵۶ گیگابایت" },
  },
  {
    id: "mock-5",
    productId: 6,
    name: "مانیتور ۲۷ اینچ ال‌جی UltraGear 27GP850",
    image: "https://picsum.photos/seed/monitor/400/400",
    basePrice: 19500000,
    quantity: 1,
    stock: 4,
    attributes: { نرخ_تازه_سازی: "165Hz", پنل: "Nano IPS" },
  },
  {
    id: "mock-6",
    productId: 7,
    variantId: 4,
    name: "اسپیکر بلوتوثی جی‌بی‌ال Charge 5",
    image: "https://picsum.photos/seed/speaker/400/400",
    basePrice: 7800000,
    discountedPrice: 6990000,
    quantity: 1,
    stock: 10,
    attributes: { رنگ: "قرمز", ضدآب: "IP67" },
  },
  {
    id: "mock-7",
    productId: 8,
    name: "پاوربانک انکر ۷۳۷ ظرفیت ۲۴۰۰۰ میلی‌آمپر",
    image: "https://picsum.photos/seed/powerbank/400/400",
    basePrice: 6500000,
    quantity: 2,
    stock: 6,
    attributes: { توان: "140W", درگاه: "USB-C" },
  },
  {
    id: "mock-8",
    productId: 9,
    variantId: 1,
    name: "تبلت آیپد ایر ۶ سایز ۱۱ اینچ",
    image: "https://picsum.photos/seed/tablet/400/400",
    basePrice: 36000000,
    discountedPrice: 34200000,
    quantity: 1,
    stock: 5,
    attributes: { رنگ: "آبی", حافظه: "۱۲۸ گیگابایت" },
  },
  {
    id: "mock-9",
    productId: 10,
    name: "هارد اکسترنال وسترن دیجیتال My Passport ۲ ترابایت",
    image: "https://picsum.photos/seed/hdd/400/400",
    basePrice: 4200000,
    quantity: 1,
    stock: 15,
    attributes: { رنگ: "مشکی", رابط: "USB 3.2" },
  },
  {
    id: "mock-10",
    productId: 11,
    variantId: 2,
    name: "کفش دویدن نایکی Air Zoom Pegasus 40",
    image: "https://picsum.photos/seed/shoes/400/400",
    basePrice: 9800000,
    discountedPrice: 8500000,
    quantity: 1,
    stock: 3,
    attributes: { سایز: "۴۲", رنگ: "سفید/مشکی" },
  },
  {
    id: "mock-11",
    productId: 12,
    variantId: 1,
    name: "کوله‌پشتی لپ‌تاپ تارگوس مدل CityLite",
    image: "https://picsum.photos/seed/backpack/400/400",
    basePrice: 3200000,
    quantity: 1,
    stock: 9,
    attributes: { مناسب_برای: "تا ۱۵.۶ اینچ", رنگ: "طوسی" },
  },
  {
    id: "mock-12",
    productId: 13,
    name: "وب‌کم لاجیتک C920 HD Pro",
    image: "https://picsum.photos/seed/webcam/400/400",
    basePrice: 4100000,
    discountedPrice: 3790000,
    quantity: 1,
    stock: 7,
    attributes: { کیفیت: "1080p", میکروفون: "استریو" },
  },
  {
    id: "mock-13",
    productId: 14,
    name: "میکروفون رومیزی هایپرایکس QuadCast S",
    image: "https://picsum.photos/seed/mic/400/400",
    basePrice: 8900000,
    quantity: 1,
    stock: 4,
    attributes: { اتصال: "USB", نورپردازی: "RGB" },
  },
  {
    id: "mock-14",
    productId: 15,
    variantId: 3,
    name: "ایرپادز پرو نسل ۲ (USB-C)",
    image: "https://picsum.photos/seed/airpods/400/400",
    basePrice: 12500000,
    discountedPrice: 11800000,
    quantity: 1,
    stock: 11,
    attributes: { گارانتی: "شرکتی", رنگ: "سفید" },
  },
  {
    id: "mock-15",
    productId: 16,
    name: "پایه نگهدارنده لپ‌تاپ آلومینیومی",
    image: "https://picsum.photos/seed/stand/400/400",
    basePrice: 1150000,
    discountedPrice: 890000,
    quantity: 2,
    stock: 20,
    attributes: { جنس: "آلومینیوم", رنگ: "نقره‌ای" },
  },
  {
    id: "mock-16",
    productId: 17,
    name: "هاب USB-C انکر ۷ در ۱",
    image: "https://picsum.photos/seed/hub/400/400",
    basePrice: 2800000,
    quantity: 1,
    stock: 14,
    attributes: { خروجی_HDMI: "4K 60Hz" },
  },
  {
    id: "mock-17",
    productId: 18,
    variantId: 1,
    name: "چراغ مطالعه هوشمند شیائومی Mi Desk Lamp 1S",
    image: "https://picsum.photos/seed/lamp/400/400",
    basePrice: 2950000,
    discountedPrice: 2590000,
    quantity: 1,
    stock: 6,
    attributes: { نور: "گرم و سرد", رنگ: "سفید" },
  },
  {
    id: "mock-18",
    productId: 19,
    name: "ماگ سفری استنلی مدل Quencher 1.18L",
    image: "https://picsum.photos/seed/mug/400/400",
    basePrice: 3600000,
    quantity: 1,
    stock: 5,
    attributes: { رنگ: "سبز یشمی", حجم: "۱.۱۸ لیتر" },
  },
  {
    id: "mock-19",
    productId: 20,
    name: "کابل شارژ بافته شده USB-C به USB-C انکر ۲ متری",
    image: "https://picsum.photos/seed/cable/400/400",
    basePrice: 750000,
    discountedPrice: 650000,
    quantity: 3,
    stock: 30,
    attributes: { طول: "۲ متر", توان: "100W" },
  },
];

export function seedMockCart() {
  const { setState } = useCartStore;
  setState({ items: MOCK_CART_ITEMS, isHydrated: true });
}

export const useCartStore = createStore<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      isHydrated: false,
      setHydrated: (isHydrated: boolean) => set({ isHydrated }),
      addItem: (newItem) => {
        const { items } = get();
        const quantityToAdd = newItem.quantity ?? 1;
        const existingIndex = items.findIndex((i) => i.id === newItem.id);

        if (existingIndex > -1) {
          const updated = [...items];
          updated[existingIndex] = {
            ...updated[existingIndex],
            quantity: updated[existingIndex].quantity + quantityToAdd,
          };
          set({ items: updated });
        } else {
          set({
            items: [
              ...items,
              {
                ...newItem,
                quantity: quantityToAdd,
              },
            ],
          });
        }
      },
      removeItem: (id) => {
        set({
          items: get().items.filter((item) => item.id !== id),
        });
      },
      updateQuantity: (id, quantity) => {
        if (quantity <= 0) {
          get().removeItem(id);
          return;
        }
        set({
          items: get().items.map((item) =>
            item.id === id ? { ...item, quantity } : item
          ),
        });
      },
      clearCart: () => {
        set({ items: [] });
      },
    }),
    {
      name: "fine-shop-cart",
      storage: createJSONStorage(() => localStorage),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    }
  )
);

export const useCartSelector = createSelectorHooks(useCartStore);

/**
 * Custom hook to safely get cart state on the client side without hydration mismatch
 */
export function useCart() {
  const isHydrated = useCartSelector.useIsHydrated();
  const items = useCartSelector.useItems();
  const addItem = useCartSelector.useAddItem();
  const removeItem = useCartSelector.useRemoveItem();
  const updateQuantity = useCartSelector.useUpdateQuantity();
  const clearCart = useCartSelector.useClearCart();

  const safeItems = isHydrated ? items : [];

  const totalItems = safeItems.reduce((acc, item) => acc + item.quantity, 0);

  const subtotalPrice = safeItems.reduce(
    (acc, item) => acc + item.basePrice * item.quantity,
    0
  );

  const totalPayablePrice = safeItems.reduce(
    (acc, item) =>
      acc + (item.discountedPrice ?? item.basePrice) * item.quantity,
    0
  );

  const totalDiscount = Math.max(0, subtotalPrice - totalPayablePrice);

  return {
    items: safeItems,
    isHydrated,
    totalItems,
    subtotalPrice,
    totalDiscount,
    totalPayablePrice,
    addItem,
    removeItem,
    updateQuantity,
    clearCart,
  };
}
