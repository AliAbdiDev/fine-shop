import { type User } from "@/core/types/entities.types";

export type LoginSuccessEnvelope = {
  data: { user: User };
  token: string;
};

export type LoginEmailValues = {
  email: string;
};

export type LoginOtpValues = {
  otp: string;
  email: string;
};
