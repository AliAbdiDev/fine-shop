import { AuthInitializer } from "@/core/states/auth";
import { getCookieValue } from "@/core/utils/cookie/serverCookie";

/**
 * Reads httpOnly auth cookies on the server and hydrates the client auth store.
 * Mount only inside private layouts so public routes remain statically renderable.
 */
export async function AuthServerWrapper() {
  const token = await getCookieValue("token");
  const userProfile = token?.trim()
    ? await getCookieValue("user-profile")
    : null;
  const userInfo = token?.trim() ? (userProfile ?? undefined) : null;

  return <AuthInitializer token={token} userInfo={userInfo} />;
}
