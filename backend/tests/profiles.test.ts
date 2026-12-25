import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import type { User } from "../src/types/auth.types";
import type { ProviderProfileRequest } from "../src/types/profiles.types";
import { generateToken } from "../src/utils/jwt";

// Bases de données en mémoire : remplacent les repositories MySQL
const store = vi.hoisted(() => ({
  users: [] as User[],
  profiles: new Map<number, Omit<ProviderProfileRequest, "categoryIds">>(),
  links: new Map<number, number[]>(), // prestataire → catégories
}));

// Maison (1) › Plomberie (2), Électricité (3) ; Jardin (4) › Tonte (5)
const CATEGORIES = [
  { id: 1, parentId: null, name: "Maison" },
  { id: 2, parentId: 1, name: "Plomberie" },
  { id: 3, parentId: 1, name: "Électricité" },
  { id: 4, parentId: null, name: "Jardin" },
  { id: 5, parentId: 4, name: "Tonte" },
];

vi.mock("../src/repositories/auth.repositories", () => ({
  AuthRepository: class {
    async findUserById(id: number) {
      return store.users.find((u) => u.id === id) ?? null;
    }
    async updateUser(id: number, data: Partial<User>) {
      Object.assign(store.users.find((u) => u.id === id)!, data);
    }
  },
}));

vi.mock("../src/repositories/categories.repositories", () => ({
  CategoryRepository: class {
    async getAllCategories() {
      return CATEGORIES;
    }
  },
}));

vi.mock("../src/repositories/reviews.repositories", () => ({
  ReviewRepository: class {
    async summaryForProvider() {
      return { average: null, count: 0 };
    }
  },
}));

vi.mock("../src/repositories/profiles.repositories", () => ({
  ProfileRepository: class {
    async findProfile(userId: number) {
      return store.profiles.get(userId) ?? null;
    }
    async findCategories(userId: number) {
      return (store.links.get(userId) ?? []).map((id) => {
        const c = CATEGORIES.find((x) => x.id === id)!;
        return { id, name: c.name, parentId: c.parentId, parentName: CATEGORIES.find((x) => x.id === c.parentId)?.name ?? null };
      });
    }
    async saveProfile(userId: number, fields: Omit<ProviderProfileRequest, "categoryIds">, categoryIds: number[]) {
      store.profiles.set(userId, fields);
      store.links.set(userId, categoryIds);
    }
  },
}));

import { createApp } from "../src/app";

const app = createApp();

function addUser(id: number, role: User["role"], firstName: string) {
  store.users.push({
    id, role, email: `user${id}@mail.com`, password: "hash-secret", firstName, lastName: "Tremblay",
    city: "Rimouski", emailVerified: false, isActive: true, createdAt: new Date("2026-11-01T12:00:00Z"),
  });
  return `token=${generateToken({ id, role })}`;
}

let ana: string;
let paul: string;

beforeEach(() => {
  store.users = [];
  store.profiles = new Map();
  store.links = new Map();
  ana = addUser(1001, "CLIENT", "Ana");
  paul = addUser(1003, "PRESTATAIRE", "Paul");
});

describe("PATCH /api/auth/me", () => {
  it("modifie seulement les champs envoyés et ne renvoie jamais le mot de passe", async () => {
    const res = await request(app).patch("/api/auth/me").set("Cookie", ana).send({ city: " Rivière-du-Loup " });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ firstName: "Ana", lastName: "Tremblay", city: "Rivière-du-Loup" });
    expect(res.body.user.password).toBeUndefined();
  });

  it("ignore l'email et le rôle (on ne devient pas ADMIN par là)", async () => {
    const res = await request(app)
      .patch("/api/auth/me")
      .set("Cookie", ana)
      .send({ firstName: "Anna", role: "ADMIN", email: "pirate@mail.com" });
    expect(res.status).toBe(200);
    expect(store.users[0]).toMatchObject({ firstName: "Anna", role: "CLIENT", email: "user1001@mail.com" });
  });

  it("refuse un corps vide ou un champ vide (400), et sans connexion (401)", async () => {
    expect((await request(app).patch("/api/auth/me").set("Cookie", ana).send({})).status).toBe(400);
    expect((await request(app).patch("/api/auth/me").set("Cookie", ana).send({ lastName: "  " })).status).toBe(400);
    expect((await request(app).patch("/api/auth/me").send({ city: "Québec" })).status).toBe(401);
  });
});

const fullProfile = {
  bio: "Plombier depuis 12 ans, travail propre et rapide.",
  experienceYears: 12,
  availability: "Soirs et fins de semaine",
  hourlyRate: 65.5,
  categoryIds: [2, 3],
};

describe("PUT /api/providers/me/profile", () => {
  it("le prestataire crée sa fiche, avec ses sous-catégories", async () => {
    const res = await request(app).put("/api/providers/me/profile").set("Cookie", paul).send(fullProfile);
    expect(res.status).toBe(200);
    expect(res.body.profile).toMatchObject({ bio: fullProfile.bio, experienceYears: 12, hourlyRate: 65.5 });
    expect(res.body.profile.categories.map((c: { name: string; parentName: string }) => `${c.parentName} › ${c.name}`)).toEqual([
      "Maison › Plomberie",
      "Maison › Électricité",
    ]);
  });

  it("remplace toute la fiche : un champ absent est effacé, les textes vides deviennent null", async () => {
    await request(app).put("/api/providers/me/profile").set("Cookie", paul).send(fullProfile);
    const res = await request(app).put("/api/providers/me/profile").set("Cookie", paul).send({ bio: "   ", categoryIds: [5] });
    expect(res.body.profile).toMatchObject({ bio: null, experienceYears: null, availability: null, hourlyRate: null });
    expect(res.body.profile.categories.map((c: { id: number }) => c.id)).toEqual([5]);
  });

  it("refuse une catégorie principale, inconnue ou en double (400)", async () => {
    for (const categoryIds of [[1], [99], [2, 2]]) {
      const res = await request(app).put("/api/providers/me/profile").set("Cookie", paul).send({ categoryIds });
      expect(res.status).toBe(400);
    }
    expect(store.profiles.size).toBe(0);
  });

  it("valide les champs (400)", async () => {
    for (const body of [{ experienceYears: -1 }, { experienceYears: 2.5 }, { hourlyRate: 0 }, { hourlyRate: 10.555 }, { bio: "x".repeat(2001) }]) {
      expect((await request(app).put("/api/providers/me/profile").set("Cookie", paul).send(body)).status).toBe(400);
    }
  });

  it("est réservé aux prestataires (403)", async () => {
    expect((await request(app).put("/api/providers/me/profile").set("Cookie", ana).send(fullProfile)).status).toBe(403);
  });
});

describe("GET /api/providers/:id", () => {
  it("renvoie la fiche publique : identité, présentation, catégories, note", async () => {
    await request(app).put("/api/providers/me/profile").set("Cookie", paul).send(fullProfile);
    const res = await request(app).get("/api/providers/1003").set("Cookie", ana);
    expect(res.status).toBe(200);
    expect(res.body.provider).toEqual({ id: 1003, firstName: "Paul", lastName: "Tremblay", city: "Rimouski", memberSince: "2026-11-01T12:00:00.000Z" });
    expect(res.body.profile.availability).toBe("Soirs et fins de semaine");
    expect(res.body.rating).toEqual({ average: null, count: 0 });
    expect(JSON.stringify(res.body)).not.toContain("hash-secret");
    expect(JSON.stringify(res.body)).not.toContain("@mail.com");
  });

  it("un prestataire sans fiche a des champs vides plutôt qu'une erreur", async () => {
    const res = await request(app).get("/api/providers/1003").set("Cookie", ana);
    expect(res.status).toBe(200);
    expect(res.body.profile).toEqual({ bio: null, experienceYears: null, availability: null, hourlyRate: null, categories: [] });
  });

  it("404 pour un client ou un id inconnu, 400 si l'id est invalide", async () => {
    expect((await request(app).get("/api/providers/1001").set("Cookie", paul)).status).toBe(404);
    expect((await request(app).get("/api/providers/999").set("Cookie", paul)).status).toBe(404);
    expect((await request(app).get("/api/providers/abc").set("Cookie", paul)).status).toBe(400);
  });
});
