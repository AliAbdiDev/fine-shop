type RouteParam = string | number;
type QueryParams = Record<string, string | number | boolean | null | undefined>;

export interface BuildRouteOptions {
    params?: Record<string, RouteParam>;
    query?: QueryParams;
}


export const ROUTES = {
    HOME: "/",
    SIGNIN: "/signin",
    SIGNIN_VERIFY: "/signin/verify",
    ADMIN: "/admin",
    PRODUCTS: "/products",
} as const;
