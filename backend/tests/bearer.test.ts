import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import type { User } from "../src/types/auth.types";

// Comptes en mémoire : remplacent MySQL
const store = vi.hoisted(() => ({ users: [] as User[] }));

vi.mock("../src/repositories/auth.repositories", () => ({
  AuthRepository: class {
    async findUserByEmail(email: string) {
      return store.users.find((u) => u.email === email) ?? null;
    }
    async findUserById(id: number) {
      return store.users.find((u) => u.id === id) ?? null;
    }
  },
}));

import { createApp } from "../src/app";
import { resetRateLimiters } from "../src/middlewares/rateLimit.middlewares";

const app = createApp();
const PASSWORD = "motdepasse123";

beforeEach(async () => {
  await resetRateLimiters();
  store.users = [
    {
      id: 1, email: "ana@mail.com", password: bcrypt.hashSync(PASSWORD, 4), role: "CLIENT",
      firstName: "Ana", lastName: "Gagnon", city: "Rimouski", emailVerified: false, isActive: true,
      passwordChangedAt: null, createdAt: new Date(),
    },
  ];
});

const getToken = async () =>
  (await request(app).post("/api/auth/token").send({ email: "ana@mail.com", password: PASSWORD })).body.token as string;

describe("POST /api/auth/token (application mobile)", () => {
  it("renvoie le jeton et l'utilisateur, sans cookie ni mot de passe", async () => {
    const res = await request(app).post("/api/auth/token").send({ email: "ana@mail.com", password: PASSWORD });
    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe("string");
    expect(res.body.user).toMatchObject({ id: 1, email: "ana@mail.com", role: "CLIENT" });
    expect(res.body.user.password).toBeUndefined();
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  it("mauvais mot de passe : 401, même message qu'au login du site", async () => {
    const res = await request(app).post("/api/auth/token").send({ email: "ana@mail.com", password: "faux" });
    expect(res.status).toBe(401);
    expect(res.body.message).toBe("Identifiants invalides");
  });

  it("champs invalides : 400", async () => {
    expect((await request(app).post("/api/auth/token").send({ email: "pas-un-email" })).status).toBe(400);
  });

  it("partage la limite anti-force brute de /login", async () => {
    for (let i = 0; i < 5; i++) {
      await request(app).post("/api/auth/token").send({ email: "ana@mail.com", password: "faux" });
    }
    const res = await request(app).post("/api/auth/token").send({ email: "ana@mail.com", password: PASSWORD });
    expect(res.status).toBe(429);
  });
});

describe("En-tête Authorization: Bearer", () => {
  it("donne accès aux routes protégées", async () => {
    const res = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${await getToken()}`);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe("ana@mail.com");
  });

  it("jeton faux, vide ou mauvais format : 401", async () => {
    for (const header of ["Bearer faux.jeton.ici", "Bearer ", "Basic abc", (await getToken())]) {
      const res = await request(app).get("/api/auth/me").set("Authorization", header);
      expect(res.status).toBe(401);
    }
  });

  it("compte désactivé : 401 même avec un jeton valide", async () => {
    const token = await getToken();
    store.users[0].isActive = false;
    expect((await request(app).get("/api/auth/me").set("Authorization", `Bearer ${token}`)).status).toBe(401);
  });

  it("jeton émis avant un changement de mot de passe : 401", async () => {
    const token = await getToken();
    store.users[0].passwordChangedAt = new Date(Date.now() + 2000);
    expect((await request(app).get("/api/auth/me").set("Authorization", `Bearer ${token}`)).status).toBe(401);
  });

  it("le cookie du site continue de fonctionner", async () => {
    const login = await request(app).post("/api/auth/login").send({ email: "ana@mail.com", password: PASSWORD });
    const cookie = (login.headers["set-cookie"] as unknown as string[])[0].split(";")[0];
    expect((await request(app).get("/api/auth/me").set("Cookie", cookie)).status).toBe(200);
  });
});
