import { describe, expect, it, vi } from "vitest";

import { type ProductImageChanges } from "@/core/contracts/product";

import { syncProductImages } from "./product-image-sync";

function makeFile(name: string): File {
  return new File(["image-binary"], name, { type: "image/webp" });
}

describe("syncProductImages", () => {
  it("skips upload when there are no image additions or removals", async () => {
    const upload = vi.fn();
    const changes: ProductImageChanges = {
      newFiles: [],
      removeImageIds: [],
    };

    const result = await syncProductImages({ id: 42, changes, upload });

    expect(result).toEqual({ status: "skipped" });
    expect(upload).not.toHaveBeenCalled();
  });

  it("uploads built FormData and returns uploaded on success", async () => {
    const upload = vi.fn().mockResolvedValue(undefined);
    const changes: ProductImageChanges = {
      newFiles: [makeFile("front.webp")],
      removeImageIds: [7],
    };

    const result = await syncProductImages({ id: 42, changes, upload });

    expect(result).toEqual({ status: "uploaded" });
    expect(upload).toHaveBeenCalledTimes(1);
    const callArg = upload.mock.calls[0]?.[0];
    expect(callArg?.id).toBe(42);
    expect(callArg?.payload).toBeInstanceOf(FormData);
  });

  it("returns failed with preserved retryState when upload throws", async () => {
    const upload = vi.fn().mockRejectedValue(new Error("Network error"));
    const changes: ProductImageChanges = {
      newFiles: [makeFile("side.webp")],
      removeImageIds: [3],
    };

    const result = await syncProductImages({ id: 99, changes, upload });

    expect(result).toEqual({
      status: "failed",
      retryState: {
        id: 99,
        changes,
      },
    });
    expect(upload).toHaveBeenCalledTimes(1);
  });
});
