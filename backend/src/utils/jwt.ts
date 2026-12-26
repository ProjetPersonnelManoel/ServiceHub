import jwt, { type SignOptions } from "jsonwebtoken";
import "dotenv/config";
import type { JwtPayload } from "../types/auth.types";

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) throw new Error("JWT_SECRET manquant dans le .env");
// Un secret court peut être retrouvé par force brute hors ligne, puis servir à forger des sessions
if (process.env.NODE_ENV === "production" && JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET doit contenir au moins 32 caractères en production");
}

const JWT_EXPIRES_IN = (process.env.JWT_EXPIRES_IN ??
  "1h") as SignOptions["expiresIn"];

export function generateToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET!, { algorithm: "HS256", expiresIn: JWT_EXPIRES_IN });
}

// Lève une erreur si le token est invalide ou expiré
export function verifyToken(token: string): JwtPayload {
  // Seul HS256 est accepté : un jeton qui annonce un autre algorithme est refusé
  return jwt.verify(token, JWT_SECRET!, { algorithms: ["HS256"] }) as JwtPayload;
}
