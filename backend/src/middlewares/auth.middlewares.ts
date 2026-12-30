import type { Request, Response, NextFunction } from "express";
import { verifyToken } from "../utils/jwt";
import { AUTH_COOKIE } from "../utils/authCookie";
import { AppError } from "../utils/AppError";
import { AuthRepository } from "../repositories/auth.repositories";
import type { JwtPayload } from "../types/auth.types";

// Ajoute req.user au type Request d'Express
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

const repo = new AuthRepository();

// Le jeton vient du cookie httpOnly (site web) ou de l'en-tête "Authorization: Bearer <jeton>"
// (application mobile, qui n'a pas de cookies)
function readToken(req: Request): string | undefined {
  const fromCookie: string | undefined = req.cookies?.[AUTH_COOKIE];
  if (fromCookie) return fromCookie;
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) return header.slice("Bearer ".length).trim() || undefined;
  return undefined;
}

// Lit le JWT, puis vérifie que le compte existe toujours et est actif
export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const token = readToken(req);
  if (!token) throw new AppError(401, "Non authentifié");

  let payload: JwtPayload;
  try {
    payload = verifyToken(token);
  } catch {
    throw new AppError(401, "Session invalide ou expirée");
  }

  // Un compte désactivé ou supprimé perd l'accès tout de suite, même avec un token encore valide
  const user = await repo.findUserById(payload.id);
  if (!user || !user.isActive)
    throw new AppError(401, "Session invalide ou expirée");

  // Mot de passe changé depuis l'ouverture de cette session (oubli, vol de compte...) : session refusée.
  // iat est en secondes : on compare à la seconde près, pour accepter le jeton émis juste après le changement
  if (user.passwordChangedAt && (payload.iat ?? 0) < Math.floor(user.passwordChangedAt.getTime() / 1000)) {
    throw new AppError(401, "Session expirée, reconnectez-vous");
  }

  // Le rôle vient de la base (toujours à jour), pas du token
  req.user = { id: user.id, role: user.role };
  next();
}

// À placer après authenticate. Exemple : authorize("ADMIN") ou authorize("PRESTATAIRE", "ADMIN")
export function authorize(...roles: JwtPayload["role"][]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw new AppError(403, "Accès interdit");
    }
    next();
  };
}
