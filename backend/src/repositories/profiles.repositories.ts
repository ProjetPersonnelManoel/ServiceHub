import { db } from "../db/connection";
import { categories, providerCategories, providerProfiles } from "../db/schema";
import { alias } from "drizzle-orm/mysql-core";
import { asc, eq } from "drizzle-orm";
import type { ProviderCategory, ProviderProfileRequest } from "../types/profiles.types";

const parent = alias(categories, "parent");

type ProfileFields = Omit<ProviderProfileRequest, "categoryIds">;

// Accès à la base uniquement : provider_profiles (0 ou 1 ligne par prestataire)
// et provider_categories (table de liaison prestataire ↔ catégories)
export class ProfileRepository {
  async findProfile(userId: number): Promise<ProfileFields | null> {
    const [row] = await db
      .select({
        bio: providerProfiles.bio,
        experienceYears: providerProfiles.experienceYears,
        availability: providerProfiles.availability,
        hourlyRate: providerProfiles.hourlyRate,
      })
      .from(providerProfiles)
      .where(eq(providerProfiles.userId, userId))
      .limit(1);
    return row ?? null;
  }

  async findCategories(userId: number): Promise<ProviderCategory[]> {
    return db
      .select({ id: categories.id, name: categories.name, parentId: categories.parentId, parentName: parent.name })
      .from(providerCategories)
      .innerJoin(categories, eq(categories.id, providerCategories.categoryId))
      .leftJoin(parent, eq(parent.id, categories.parentId))
      .where(eq(providerCategories.providerId, userId))
      .orderBy(asc(parent.name), asc(categories.name));
  }

  // Tout ou rien (transaction) : la fiche est créée ou mise à jour, et ses catégories remplacées
  async saveProfile(userId: number, fields: ProfileFields, categoryIds: number[]): Promise<void> {
    await db.transaction(async (tx) => {
      // INSERT … ON DUPLICATE KEY UPDATE : user_id est UNIQUE, donc une seule fiche par prestataire
      await tx
        .insert(providerProfiles)
        .values({ userId, ...fields })
        .onDuplicateKeyUpdate({ set: fields });

      await tx.delete(providerCategories).where(eq(providerCategories.providerId, userId));
      if (categoryIds.length > 0) {
        await tx.insert(providerCategories).values(categoryIds.map((categoryId) => ({ providerId: userId, categoryId })));
      }
    });
  }
}
