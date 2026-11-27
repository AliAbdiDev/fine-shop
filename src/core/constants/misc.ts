import { type Route as NextRoute } from "next";

import { type LayoutRoutes, type AppRoutes } from "../../../.next/types/routes";

export const BRAND_NAME = 'سرو'

export const BREAKPOINTS = {
    xs: 480,
    sm: 640,
    md: 768,
    lg: 1024,
    xl: 1280,
} as const

export const APP_MODE = {
    isDev: () => process.env.NODE_ENV === 'development',
    isProd: () => process.env.NODE_ENV === 'production',
    isClient: () => typeof window !== 'undefined',
};

//---- ROLES
export const ROLES = {
    GUEST: 'guest',
    BUYER: 'buyer',
    ADMIN: 'admin',
} as const

export type Role = (typeof ROLES)[keyof typeof ROLES]
export type Route = AppRoutes | LayoutRoutes

export const ROUTES = {
    // shop
    HOME: '/',
    SHOP: '/shop',
    CART: '/cart',
    PROFILE: '/profile',
    PROFILE_INFO: '/profile/info',
    PROFILE_ADDRESSES: '/profile/addresses',
    PROFILE_ORDERS: '/profile/orders',

    // auth
    SIGNIN: '/signin',
    SIGNIN_VERIFY: '/signin/verify',

    // admin
    ADMIN: '/admin',
    USERS: '/admin/users',
    PANEL_PROFILE: '/admin/profile',
    PRODUCTS: '/admin/products',
    PRODUCTS_CREATE_UPDATE: '/admin/products/create-update',
} as const satisfies Record<string, Route>;

export type Routekeys = keyof typeof ROUTES

export const ROLE_HOME: Record<Role, Route> = {
    [ROLES.GUEST]: ROUTES.HOME,
    [ROLES.BUYER]: ROUTES.HOME,
    [ROLES.ADMIN]: ROUTES.ADMIN,
}

export const getCategoryRoute = (slug: string): NextRoute =>
    `/shop/category/${slug}` as NextRoute;

// dynamic route examp
// export const ROUTES = {
//   PRODUCT: (id: string) => `/products/${id}`,
//   PRODUCTS: '/products',
// } as const
