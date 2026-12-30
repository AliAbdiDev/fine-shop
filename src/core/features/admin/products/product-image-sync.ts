import { isNull } from "@sindresorhus/is";

import {
  buildProductImagesFormData,
  type ProductImageChanges,
} from "@/core/contracts/product";
import { type EntityId } from "@/core/types/entities.types";

export type ImageRetryState = {
  id: EntityId;
  changes: ProductImageChanges;
};

export type SyncProductImagesResult =
  | { status: "skipped" }
  | { status: "uploaded" }
  | { status: "failed"; retryState: ImageRetryState };

export async function syncProductImages({
  id,
  changes,
  upload,
}: {
  id: EntityId;
  changes: ProductImageChanges;
  upload: (params: { id: EntityId; payload: FormData }) => Promise<unknown>;
}): Promise<SyncProductImagesResult> {
  const formData = buildProductImagesFormData(changes);
  if (isNull(formData)) {
    return { status: "skipped" };
  }

  try {
    await upload({ id, payload: formData });
    return { status: "uploaded" };
  } catch {
    return {
      status: "failed",
      retryState: { id, changes },
    };
  }
}
