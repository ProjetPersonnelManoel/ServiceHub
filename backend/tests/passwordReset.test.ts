import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { createHash } from "node:crypto";
import type { User } from "../src/types/auth.types";
import type { PasswordResetToken } from "../src/repositories/passwordReset.repositories";

// Bases en mémoire + boîte mail factice : remplacent MySQL et le SMTP
const store = vi.hoisted(() => ({
  users: [] as User[],
  tokens: [] as PasswordResetToken[],
  nextId: 1,
}));

vi.mock("../src/utils/mailer", () => ({ sendMail: vi.fn(async () => {}) }));

vi.mock("../src/repositories/auth.repositories", () => ({
  AuthRepository: class {
    async findUserByEmail(email: string) {
      return store.users.find((u) => u.email === email) ?? null;
    }
    async findUserById(id: number) {
      return store.users.find((u) => u.id === id) ?? null;
    }
    async updatePassword(id: number, hashedPassword: string, changedAt: Date) {
      const user = store.users.find((u) => u.id === id)!;
      user.password = hashedPassword;
      user.passwordChangedAt = changedAt;
    }
  },
}));

vi.mock("../src/repositories/passwordReset.repositories", () => ({
  PasswordResetRepository: class {
    async replaceToken(userId: number, tokenHash: string, expiresAt: Date) {
      store.tokens = store.tokens.filter((t) => t.userId !== userId);
      store.tokens.push({ id: store.nextId++, userId, tokenHash, expiresAt, createdAt: new Date() });
    }
    async findForUser(userId: number) {
      return store.tokens.find((t) => t.userId === userId) ?? null;
    }
    async findValid(tokenHash: string) {
      return store.tokens.find((t) => t.tokenHash === tokenHash && t.expiresAt > new Date()) ?? null;
    }
    async consume(token: PasswordResetToken, hashedPassword: string, changedAt: Date) {
      if (!store.tokens.some((t) => t.id === token.id)) return false;
      const user = store.users.find((u) => u.id === token.userId)!;
      user.password = hashedPassword;
      user.passwordChangedAt = changedAt;
      store.tokens = store.tokens.filter((t) => t.userId !== token.userId);
      return true;
    }
  },
}));

import { createApp } from "../src/app";
import { resetRateLimiters } from "../src/middlewares/rateLimit.middlewares";
import { sendMail } from "../src/utils/mailer";

const app = createApp();
const mail = vi.mocked(sendMail);
const SAME_ANSWER = "Si un compte existe avec cet email, un lien de réinitialisation vient d'être envoyé.";
const OLD_PASSWORD = "AncienMotDePasse1";
const NEW_PASSWORD = "NouveauMotDePasse2";

function addUser(email = "ana@mail.com", isActive = true): User {
  const user: User = {
    id: store.nextId++, email, password: bcrypt.hashSync(OLD_PASSWORD, 4), role: "CLIENT",
    firstName: "Ana", lastName: "Gagnon", city: "Rimouski", emailVerified: false, isActive,
    passwordChangedAt: null, createdAt: new Date(),
  };
  store.users.push(user);
  return user;
}

// Cookie d'une session ouverte il y a une minute (avant tout changement de mot de passe)
function oldSessionCookie(user: User) {
  const token = jwt.sign(
    { id: user.id, role: user.role, iat: Math.floor(Date.now() / 1000) - 60 },
    process.env.JWT_SECRET!,
    { algorithm: "HS256", expiresIn: "1h" },
  );
  return `token=${token}`;
}

const forgot = (email: unknown) => request(app).post("/api/auth/forgot-password").send({ email });
const reset = (token: unknown, password: unknown = NEW_PASSWORD) =>
  request(app).post("/api/auth/reset-password").send({ token, password });
const login = (email: string, password: string) => request(app).post("/api/auth/login").send({ email, password });

// Le jeton en clair n'existe que dans le lien de l'email
function tokenFromLastMail(): string {
  const { text } = mail.mock.calls.at(-1)![0];
  const match = text.match(/reset-password\?token=([\w-]+)/);
  if (!match) throw new Error("lien absent de l'email");
  return match[1];
}

beforeEach(async () => {
  store.users = [];
  store.tokens = [];
  store.nextId = 1;
  mail.mockClear();
  await resetRateLimiters();
});

describe("POST /api/auth/forgot-password", () => {
  it("email inconnu : même réponse, aucun email envoyé", async () => {
    const res = await forgot("personne@mail.com");
    expect(res.status).toBe(200);
    expect(res.body.message).toBe(SAME_ANSWER);
    expect(mail).not.toHaveBeenCalled();
  });

  it("email connu : même réponse, email avec un lien ; seul le hash du jeton est stocké", async () => {
    addUser();
    const res = await forgot("  ANA@mail.com "); // nettoyé comme à la connexion
    expect(res.status).toBe(200);
    expect(res.body.message).toBe(SAME_ANSWER);

    expect(mail).toHaveBeenCalledTimes(1);
    expect(mail.mock.calls[0][0].to).toBe("ana@mail.com");
    const token = tokenFromLastMail();
    expect(token.length).toBeGreaterThanOrEqual(43); // 32 octets aléatoires

    expect(store.tokens).toHaveLength(1);
    expect(store.tokens[0].tokenHash).toBe(createHash("sha256").update(token).digest("hex"));
    expect(store.tokens[0].tokenHash).not.toContain(token);
    const minutes = (store.tokens[0].expiresAt.getTime() - Date.now()) / 60000;
    expect(minutes).toBeGreaterThan(29);
    expect(minutes).toBeLessThanOrEqual(30);
  });

  it("compte désactivé : aucun email", async () => {
    addUser("ana@mail.com", false);
    expect((await forgot("ana@mail.com")).status).toBe(200);
    expect(mail).not.toHaveBeenCalled();
  });

  it("anti-spam : pas de 2e email avant une minute ; ensuite le nouveau jeton remplace l'ancien", async () => {
    addUser();
    await forgot("ana@mail.com");
    await forgot("ana@mail.com");
    expect(mail).toHaveBeenCalledTimes(1);

    store.tokens[0].createdAt = new Date(Date.now() - 2 * 60 * 1000);
    const first = store.tokens[0].tokenHash;
    await forgot("ana@mail.com");
    expect(mail).toHaveBeenCalledTimes(2);
    expect(store.tokens).toHaveLength(1);
    expect(store.tokens[0].tokenHash).not.toBe(first);
  });

  it("email invalide : 400", async () => {
    expect((await forgot("pas-un-email")).status).toBe(400);
    expect((await forgot(undefined)).status).toBe(400);
  });

  it("limité à 5 demandes par 15 minutes (429 ensuite)", async () => {
    for (let i = 0; i < 5; i++) expect((await forgot("x@mail.com")).status).toBe(200);
    expect((await forgot("x@mail.com")).status).toBe(429);
  });
});

describe("POST /api/auth/reset-password", () => {
  it("lien valide : nouveau mot de passe actif, l'ancien ne marche plus", async () => {
    addUser();
    await forgot("ana@mail.com");
    expect((await reset(tokenFromLastMail())).status).toBe(204);

    expect((await login("ana@mail.com", NEW_PASSWORD)).status).toBe(200);
    expect((await login("ana@mail.com", OLD_PASSWORD)).status).toBe(401);
    expect(store.tokens).toHaveLength(0);
  });

  it("usage unique : le même lien ne marche pas deux fois", async () => {
    addUser();
    await forgot("ana@mail.com");
    const token = tokenFromLastMail();
    expect((await reset(token)).status).toBe(204);
    const again = await reset(token, "EncoreUnAutre3");
    expect(again.status).toBe(400);
    expect(again.body.message).toMatch(/plus valide/);
    expect((await login("ana@mail.com", NEW_PASSWORD)).status).toBe(200);
  });

  it("lien expiré : 400, mot de passe inchangé", async () => {
    addUser();
    await forgot("ana@mail.com");
    store.tokens[0].expiresAt = new Date(Date.now() - 1000);
    expect((await reset(tokenFromLastMail())).status).toBe(400);
    expect((await login("ana@mail.com", OLD_PASSWORD)).status).toBe(200);
  });

  it("jeton inconnu ou absent : 400", async () => {
    addUser();
    expect((await reset("n-importe-quoi")).status).toBe(400);
    expect((await reset("")).status).toBe(400);
    expect((await reset(undefined)).status).toBe(400);
  });

  it("limité à 10 essais par 15 minutes, compteur séparé de la demande d'email", async () => {
    addUser();
    await forgot("ana@mail.com");
    for (let i = 0; i < 10; i++) expect((await reset("faux-jeton")).status).toBe(400);
    expect((await reset("faux-jeton")).status).toBe(429);
  });

  it("mot de passe trop court : 400, et le lien reste utilisable", async () => {
    addUser();
    await forgot("ana@mail.com");
    const token = tokenFromLastMail();
    const res = await reset(token, "court");
    expect(res.status).toBe(400);
    expect(res.body.errors.password).toBeDefined();
    expect((await reset(token)).status).toBe(204);
  });
});

describe("Sessions après un changement de mot de passe", () => {
  it("après réinitialisation, les sessions ouvertes avant sont refusées", async () => {
    const user = addUser();
    const before = oldSessionCookie(user);
    expect((await request(app).get("/api/auth/me").set("Cookie", before)).status).toBe(200);

    await forgot("ana@mail.com");
    await reset(tokenFromLastMail());

    const res = await request(app).get("/api/auth/me").set("Cookie", before);
    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/reconnectez-vous/);

    // Une nouvelle connexion fonctionne
    const fresh = await login("ana@mail.com", NEW_PASSWORD);
    const cookie = (fresh.headers["set-cookie"] as unknown as string[])[0].split(";")[0];
    expect((await request(app).get("/api/auth/me").set("Cookie", cookie)).status).toBe(200);
  });

  it("changer son mot de passe garde la session en cours (nouveau cookie) et coupe les autres", async () => {
    const user = addUser();
    const current = oldSessionCookie(user);
    const otherDevice = oldSessionCookie(user);

    const res = await request(app)
      .patch("/api/auth/password")
      .set("Cookie", current)
      .send({ currentPassword: OLD_PASSWORD, newPassword: NEW_PASSWORD });
    expect(res.status).toBe(204);
    const renewed = (res.headers["set-cookie"] as unknown as string[])[0].split(";")[0];

    expect((await request(app).get("/api/auth/me").set("Cookie", renewed)).status).toBe(200);
    expect((await request(app).get("/api/auth/me").set("Cookie", otherDevice)).status).toBe(401);
  });

  it("sans changement de mot de passe, rien ne change pour les sessions", async () => {
    const user = addUser();
    expect((await request(app).get("/api/auth/me").set("Cookie", oldSessionCookie(user))).status).toBe(200);
  });
});
