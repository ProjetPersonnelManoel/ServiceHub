import { ProfileRepository } from "../repositories/profiles.repositories";
import { AuthRepository } from "../repositories/auth.repositories";
import { CategoryRepository } from "../repositories/categories.repositories";
import { ReviewRepository } from "../repositories/reviews.repositories";
import { AppError } from "../utils/AppError";
import type { ProviderProfileRequest, ProviderPublicProfile } from "../types/profiles.types";

const repo = new ProfileRepository();
const authRepo = new AuthRepository();
const categoryRepo = new CategoryRepository();
const reviewRepo = new ReviewRepository();

export class ProfileService {
  // Fiche publique : identité, présentation, catégories et note moyenne.
  // Un prestataire qui n'a pas encore rempli sa fiche a des champs à null
  async getProvider(providerId: number): Promise<ProviderPublicProfile> {
    const user = await authRepo.findUserById(providerId);
    if (!user || user.role !== "PRESTATAIRE") throw new AppError(404, "Prestataire introuvable");

    const [profile, categories, rating] = await Promise.all([
      repo.findProfile(providerId),
      repo.findCategories(providerId),
      reviewRepo.summaryForProvider(providerId),
    ]);
    return {
      provider: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        city: user.city,
        memberSince: user.createdAt,
      },
      profile: {
        bio: profile?.bio ?? null,
        experienceYears: profile?.experienceYears ?? null,
        availability: profile?.availability ?? null,
        hourlyRate: profile?.hourlyRate ?? null,
        categories,
      },
      rating,
    };
  }

  // Le prestataire connecté remplace sa fiche. Seules les sous-catégories sont acceptées,
  // comme pour les demandes ("Plomberie", pas "Maison")
  async saveMyProfile(providerId: number, { categoryIds, ...fields }: ProviderProfileRequest) {
    if (categoryIds.length > 0) {
      const all = await categoryRepo.getAllCategories();
      const subcategoryIds = new Set(all.filter((c) => c.parentId !== null).map((c) => c.id));
      if (categoryIds.some((id) => !subcategoryIds.has(id))) {
        throw new AppError(400, "Choisissez des sous-catégories existantes (ex. Plomberie)");
      }
    }
    await repo.saveProfile(providerId, fields, categoryIds);
    return this.getProvider(providerId);
  }
}
