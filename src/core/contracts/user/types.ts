import { type EntityId } from "@/core/types/entities.types";

//------ Shared Value Types
export type UserAvatarValue = string | File | null;

//------ Response
export type UserResponse = {
  id?: EntityId;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phoneNumber: string | null;
  avatar?: UserAvatarValue;
  isActive?: boolean;
  isSuperuser?: boolean;
  lastLogin?: string | number | null;
  createdAt?: string | number;
  updatedAt?: string | number;
};

export type UsersResponse = Array<UserResponse>;

export type UserProfile = Partial<UserResponse>;

//------ Payload Request
export type ActivateUserPayload = {
  id: EntityId;
  isActive: boolean;
};
