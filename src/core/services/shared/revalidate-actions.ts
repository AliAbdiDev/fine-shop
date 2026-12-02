"use server";

import { revalidateTag } from "next/cache";

import { type CacheTag } from "./cache-tags";

/** Revalidate a typed Next.js cache tag from client mutations or server actions. */
export async function revalidateTagWithTags(
  tag: CacheTag,
  profile: Parameters<typeof revalidateTag>[1],
) {
  revalidateTag(tag, profile);
}
