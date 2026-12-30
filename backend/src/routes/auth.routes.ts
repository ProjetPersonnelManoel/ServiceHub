import { Router } from "express";
import { AuthController } from "../controllers/auth.controller";
import { authenticate } from "../middlewares/auth.middlewares";
import { validate } from "../middlewares/validate.middlewares";
import {
  forgotPasswordLimiter,
  loginLimiter,
  resetPasswordLimiter,
  sensitiveLimiter,
} from "../middlewares/rateLimit.middlewares";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateMeSchema,
} from "../validation/auth.validation";

export const authRouter = (): Router => {
  const router = Router();
  const authController = new AuthController();

  router.post(
    "/register",
    sensitiveLimiter,
    validate(registerSchema),
    authController.register,
  );
  router.post(
    "/login",
    loginLimiter,
    validate(loginSchema),
    authController.login,
  );
  // Application mobile : renvoie { token, user } au lieu de poser un cookie (même limite que /login)
  router.post(
    "/token",
    loginLimiter,
    validate(loginSchema),
    authController.token,
  );
  router.post("/logout", authController.logout);
  router.get("/me", authenticate, authController.me);
  router.patch("/me", authenticate, validate(updateMeSchema), authController.updateMe);
  router.patch(
    "/password",
    sensitiveLimiter,
    authenticate,
    validate(changePasswordSchema),
    authController.changePassword,
  );

  // Mot de passe oublié : email avec un lien, puis choix du nouveau mot de passe
  router.post(
    "/forgot-password",
    forgotPasswordLimiter,
    validate(forgotPasswordSchema),
    authController.forgotPassword,
  );
  router.post(
    "/reset-password",
    resetPasswordLimiter,
    validate(resetPasswordSchema),
    authController.resetPassword,
  );

  return router;
};
