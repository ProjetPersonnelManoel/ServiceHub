// src/controllers/auth.controller.ts
import type { Request, Response } from "express";
import { AuthService, toPublicUser } from "../services/auth.services";
import { PasswordResetService } from "../services/passwordReset.services";
import { AuthRepository } from "../repositories/auth.repositories";
import { AppError } from "../utils/AppError";
import { clearAuthCookie, setAuthCookie } from "../utils/authCookie";

const service = new AuthService();
const resetService = new PasswordResetService();
const repo = new AuthRepository();

// Express 5 transmet automatiquement les erreurs async à errorHandler
// Le JWT voyage uniquement dans le cookie httpOnly : il n'est jamais renvoyé dans le JSON
export class AuthController {
  register = async (req: Request, res: Response) => {
    const { token, user } = await service.register(req.body);
    setAuthCookie(res, token);
    res.status(201).json({ user });
  };

  login = async (req: Request, res: Response) => {
    const { token, user } = await service.login(req.body);
    setAuthCookie(res, token);
    res.json({ user });
  };

  // Application mobile : même vérification que login, mais le jeton est renvoyé dans la réponse
  // (pas de cookie). L'app le garde dans un stockage sécurisé et l'envoie en "Authorization: Bearer"
  token = async (req: Request, res: Response) => {
    res.json(await service.login(req.body));
  };

  me = async (req: Request, res: Response) => {
    const user = await repo.findUserById(req.user!.id);
    if (!user) throw new AppError(404, "Utilisateur introuvable");
    res.json({ user: toPublicUser(user) });
  };

  // Pas besoin d'être authentifié : on doit pouvoir effacer un cookie expiré
  logout = async (req: Request, res: Response) => {
    clearAuthCookie(res);
    res.status(204).end();
  };

  updateMe = async (req: Request, res: Response) => {
    res.json({ user: await service.updateMe(req.user!.id, req.body) });
  };

  changePassword = async (req: Request, res: Response) => {
    // Nouveau cookie : l'ancien jeton est désormais refusé (émis avant le changement)
    setAuthCookie(res, await service.changePassword(req.user!.id, req.body));
    res.status(204).end();
  };

  // Toujours la même réponse : on ne révèle pas si l'email est inscrit
  forgotPassword = async (req: Request, res: Response) => {
    await resetService.requestReset(req.body);
    res.json({ message: "Si un compte existe avec cet email, un lien de réinitialisation vient d'être envoyé." });
  };

  resetPassword = async (req: Request, res: Response) => {
    await resetService.resetPassword(req.body);
    res.status(204).end();
  };
}
