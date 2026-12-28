import bcrypt from "bcrypt";
import { AuthRepository } from "../repositories/auth.repositories";
import { generateToken } from "../utils/jwt";
import { AppError } from "../utils/AppError";
import type {
  ChangePasswordRequest,
  UpdateMeRequest,
  LoginRequest,
  RegisterRequest,
  User,
} from "../types/auth.types";

const repo = new AuthRepository();
export const SALT_ROUNDS = 10;

// Hash factice comparé quand l'email n'existe pas : la réponse prend alors le même temps
// que pour un vrai compte, et on ne peut plus deviner qui est inscrit en chronométrant le login
const DUMMY_HASH = bcrypt.hashSync("mot-de-passe-factice", SALT_ROUNDS);

// Ne jamais renvoyer le hash au client
export const toPublicUser = ({ password, passwordChangedAt, ...rest }: User) => rest;

export class AuthService {
  async register(data: RegisterRequest) {
    if (await repo.findUserByEmail(data.email)) {
      throw new AppError(409, "Email déjà utilisé");
    }
    const hashed = await bcrypt.hash(data.password, SALT_ROUNDS);
    const user = await repo.createUser({ ...data, password: hashed });
    const token = generateToken({ id: user.id, role: user.role });
    return { token, user: toPublicUser(user) };
  }

  async login({ email, password }: LoginRequest) {
    const user = await repo.findUserByEmail(email);
    // Même message ET même durée dans les deux cas pour ne pas révéler si l'email existe
    const valid = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
    if (!user || !valid) {
      throw new AppError(401, "Identifiants invalides");
    }
    if (!user.isActive) throw new AppError(403, "Compte désactivé");
    const token = generateToken({ id: user.id, role: user.role });
    return { token, user: toPublicUser(user) };
  }

  // Renvoie un nouveau JWT : changer le mot de passe déconnecte les AUTRES sessions, pas celle-ci
  async changePassword(
    userId: number,
    { currentPassword, newPassword }: ChangePasswordRequest,
  ): Promise<string> {
    const user = await repo.findUserById(userId);
    if (!user) throw new AppError(404, "Utilisateur introuvable");
    if (!(await bcrypt.compare(currentPassword, user.password))) {
      throw new AppError(400, "Mot de passe actuel incorrect");
    }
    await repo.updatePassword(
      userId,
      await bcrypt.hash(newPassword, SALT_ROUNDS),
      new Date(),
    );
    return generateToken({ id: user.id, role: user.role });
  }

  // Modifier son prénom, son nom ou sa ville. Renvoie l'utilisateur à jour (sans le mot de passe)
  async updateMe(userId: number, data: UpdateMeRequest) {
    await repo.updateUser(userId, data);
    const user = await repo.findUserById(userId);
    if (!user) throw new AppError(404, "Utilisateur introuvable");
    return toPublicUser(user);
  }
}
