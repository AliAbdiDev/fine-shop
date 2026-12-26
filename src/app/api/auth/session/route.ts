import { NextResponse } from "next/server";

import { getCookieValue } from "@/core/utils/cookie/serverCookie";

/**
 * Lightweight session status endpoint for public header UI so public pages
 * do not call `cookies()` during SSR and can remain statically generated.
 */
export async function GET() {
  const token = await getCookieValue("token");
  const hasToken = Boolean(token?.trim());
  const profile = hasToken ? await getCookieValue("user-profile") : null;

  return NextResponse.json(
    {
      isSignedIn: hasToken,
      isSuperuser: Boolean(profile?.isSuperuser),
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
