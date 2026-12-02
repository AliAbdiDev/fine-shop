import "server-only";

import { APP_MODE } from "@/core/constants/misc";
import { type CookieOptions } from "@/core/utils/cookie/types";

/** Shared session cookie options used by auth and profile server actions. */
export const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: APP_MODE.isProd(),
  sameSite: "lax",
  path: "/",
  maxAge: 60 * 60 * 24 * 7,
};
