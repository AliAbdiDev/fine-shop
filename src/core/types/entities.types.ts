export type EntityId = number;

export type Image = {
    url: string;
    alt: string;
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

export type Category = {
    id?: EntityId;
    name: string;
    slug: string;
};
export type Categorys = Array<Category>;