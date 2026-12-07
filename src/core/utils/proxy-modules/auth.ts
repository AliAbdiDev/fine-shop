import { NextResponse, type NextRequest } from 'next/server'

import { type Role, ROLE_HOME, ROLES, ROUTES } from '@/core/constants/misc'
import { requestCookies } from '@/core/utils/cookie/proxyCookie'

type RouteRule = {
    routes: readonly string[]
    allowedRoles: readonly Role[]
}

// Keep more specific prefixes above broader ones because matching is prefix-based.
const ROUTE_RULES: readonly RouteRule[] = [
    {
        routes: [ROUTES.SIGNIN_VERIFY, ROUTES.SIGNIN],
        allowedRoles: [ROLES.GUEST],
    },
    {
        routes: [ROUTES.ADMIN],
        allowedRoles: [ROLES.ADMIN],
    },
    {
        routes: [ROUTES.PROFILE],
        allowedRoles: [ROLES.BUYER],
    },
]

function isMatch(pathname: string, routes: readonly string[]) {
    return routes.some(route =>
        route === '/'
            ? pathname === '/'
            : pathname === route || pathname.startsWith(`${route}/`),
    )
}

function getUserRole(req: NextRequest): Role {
    const cookies = requestCookies(req)
    const token = cookies.value('token')
    if (!token?.trim()) return ROLES.GUEST

    const profile = cookies.value('user-profile')
    return profile?.isSuperuser ? ROLES.ADMIN : ROLES.BUYER
}

export function authRedirect(req: NextRequest) {
    const { pathname } = req.nextUrl
    const matchedRule = ROUTE_RULES.find(rule => isMatch(pathname, rule.routes))

    // Unlisted routes are public and accessible to everyone.
    if (!matchedRule) return

    const userRole = getUserRole(req)
    if (matchedRule.allowedRoles.includes(userRole)) return

    const fallbackRoute = userRole === ROLES.GUEST ? ROUTES.SIGNIN : ROLE_HOME[userRole]
    return NextResponse.redirect(new URL(fallbackRoute, req.url))
}