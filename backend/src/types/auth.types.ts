export interface User {
  id: number;
  email: string;
  password: string;
  role: "CLIENT" | "PRESTATAIRE" | "ADMIN";
  firstName: string;
  lastName: string;
  city: string;
  emailVerified: boolean;
  isActive: boolean;
  passwordChangedAt?: Date | null;
  createdAt: Date;
}

// Déduits des schémas Zod (source unique de vérité)
export type {
  ChangePasswordRequest,
  ForgotPasswordRequest,
  LoginRequest,
  RegisterRequest,
  ResetPasswordRequest,
  UpdateMeRequest,
} from "../validation/auth.validation";

export interface JwtPayload {
  id: number;
  role: "CLIENT" | "PRESTATAIRE" | "ADMIN";
  iat?: number; // date d'émission (secondes), ajoutée par jsonwebtoken
}
