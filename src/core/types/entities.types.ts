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

export type ProductColor = {
    id?: EntityId;
    label: string;
    value: string;
    hex: string
}

export type ProductColors = Array<ProductColor>;

export type ProductVariant = {
    id: EntityId;
    stock: number;
    basePrice: number;
    discountedPrice: number;
    attributes: Record<string, string>;
    color?: EntityId;
};

export type ProductVariants = Array<ProductVariant>

export type ProductBase = {
    id: EntityId;
    category: string;
    categoryLabel?: string;
    description?: string;
    images: ImagesWithFile;
    stock: number;
    isAvailable: boolean;
    attributeList: ProductAttributes;
    colorList: ProductColors;
    variants: ProductVariants;
};

export type ProductListItem = ProductBase & {
    title: string;
    basePrice: number;
    discountedPrice: number;
};

export type ProductList = Array<ProductListItem>;

export type Category = {
    id?: EntityId;
    name: string;
    slug: string;
};
export type Categorys = Array<Category>;