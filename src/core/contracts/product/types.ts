import { type EntityId } from "@/core/types/entities.types";

//------ Response

export type ProductImageResponse = {
    id: EntityId;
    url: string;
    alt: string;
};

export type Image = {
    url: string;
    alt: string;
};

export type ImageWithFile = Image | File;

export type ImagesWithFile = Array<ImageWithFile>;

export type ProductColorResponse = {
    value: string;
    label: string;
    hex: string;
};

export type ProductColorOption = ProductColorResponse & {
    id?: EntityId;
};

export type ProductAttributeValueResponse = {
    label: string;
    value: string;
};

export type ProductAttributeResponse = {
    key: string;
    label: string;
    values: Array<ProductAttributeValueResponse>;
};

export type ProductVariantResponse = {
    id: EntityId;
    stock: number;
    basePrice: number;
    discountedPrice: number | null;
    attributes: Record<string, string>;
    color: ProductColorResponse | null;
};

type ProductResponseBase = {
    id: EntityId;
    title: string;
    category: string;
    categoryLabel: string;
    description: string;
    images: Array<ProductImageResponse>;
    isAvailable: boolean;
    stock: number;
    attributeList: Array<ProductAttributeResponse>;
    colorList: Array<ProductColorResponse>;
};

export type ProductListItemResponse = ProductResponseBase & {
    basePrice: number;
    discountedPrice: number | null;
};

export type ProductDetailResponse = ProductResponseBase & {
    variants: Array<ProductVariantResponse>;
};


//------ Payload Request
export type CreateProductVariantPayload = {
    basePrice: string;
    discountedPrice: string | null;
    stock: number;
    attributes: Record<string, string>;
    color: number | null;
};

export type UpdateProductVariantPayload = CreateProductVariantPayload & {
    id?: number;
};

export type ProductPayload = {
    title: string;
    description: string;
    category: number;
    images: Array<string>;
    variants: Array<CreateProductVariantPayload>;
    isAvailable: boolean;
};

export type UpdateProductPayload = Omit<ProductPayload, "variants" | "images"> & {
    variants: Array<UpdateProductVariantPayload>;
    removeImageIds?: Array<number>;
};
