export type EntityId = number;

export type Image = {
    url: string;
    alt: string;
    id?: EntityId;
};

export type ImageWithFile = Image | File;

export type ImagesWithFile = Array<ImageWithFile>;

export type User = {
    id?: EntityId;
    email: string;
    firstName: string | null;
    lastName: string | null;
    phoneNumber: string | null;
    avatar?: string | File | null;
    isActive?: boolean;
    isSuperuser?: boolean;
    lastLogin?: string | number | null;
    createdAt?: string | number;
    updatedAt?: string | number
};
export type Users = Array<User>;

// ------------- Product --------------
export type ProductAttributeValue = {
    label: string;
    value: string;
};

export type ProductAttribute = {
    id?: EntityId;
    key: string;
    label: string;
    values: Array<ProductAttributeValue>;
};

export type ProductAttributes = Array<ProductAttribute>;

export type ProductVariant = {
    id: EntityId;
    stock: number;
    basePrice: number;
    discountedPrice: number;
    attributes: Record<string, string>;
};

export type ProductVariantPayload = {
    id?: EntityId;
    stock: number;
    base_price: string;
    discounted_price: string;
    attributes: Record<string, string>;
};

export type ProductBase = {
    id: EntityId;
    category: string;
    categoryLabel?: string;
    description?: string;
    images: ImagesWithFile;
    stock: number;
    isAvailable: boolean;
    attributeList: ProductAttributes;
};

export type ProductListItem = ProductBase & {
    name: string;
    basePrice: number;
    discountedPrice: number;
};

export type ProductDetail = ProductBase & {
    title: string;
    variants: Array<ProductVariant>;
};

export type ProductList = Array<ProductListItem>;

export type Category = {
    id?: EntityId;
    name: string;
    slug: string;
};
export type Categorys = Array<Category>;