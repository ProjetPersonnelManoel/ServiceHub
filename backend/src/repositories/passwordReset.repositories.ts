import { db } from "../db/connection";
import { passwordResetTokens, users } from "../db/schema";
import { and, eq, gt } from "drizzle-orm";

export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;

export class PasswordResetRepository {
  // Un seul jeton actif par compte : une nouvelle demande remplace la précédente
  async replaceToken(userId: number, tokenHash: string, expiresAt: Date): Promise<void> {
    await db.transaction(async (tx) => {
      await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, userId));
      await tx.insert(passwordResetTokens).values({ userId, tokenHash, expiresAt });
    });
  }

  // Jeton le plus récent d'un compte (pour limiter les envois répétés)
  async findForUser(userId: number): Promise<PasswordResetToken | null> {
    const [token] = await db
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.userId, userId))
      .limit(1);
    return token ?? null;
  }

  // Jeton existant et pas encore expiré
  async findValid(tokenHash: string): Promise<PasswordResetToken | null> {
    const [token] = await db
      .select()
      .from(passwordResetTokens)
      .where(and(eq(passwordResetTokens.tokenHash, tokenHash), gt(passwordResetTokens.expiresAt, new Date())))
      .limit(1);
    return token ?? null;
  }

  // Tout ou rien : supprime le jeton (usage unique), change le mot de passe, efface les autres jetons.
  // false si le jeton a déjà servi entre-temps (deux clics simultanés : un seul passe)
  async consume(token: PasswordResetToken, hashedPassword: string, changedAt: Date): Promise<boolean> {
    return db.transaction(async (tx) => {
      const [deleted] = await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.id, token.id));
      if (deleted.affectedRows !== 1) return false;
      await tx
        .update(users)
        .set({ password: hashedPassword, passwordChangedAt: changedAt })
        .where(eq(users.id, token.userId));
      await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, token.userId));
      return true;
    });
  }
}
