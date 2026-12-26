import { type UserResponse } from "@/core/contracts/user";

export type LoginSuccessEnvelope = {
  data: { user: UserResponse };
  token: string;
};

export type LoginEmailValues = {
  email: string;
};

export type LoginOtpValues = {
  otp: string;
  email: string;
};

export type SessionStatus = {
  isSignedIn: boolean;
  isSuperuser: boolean;
};
