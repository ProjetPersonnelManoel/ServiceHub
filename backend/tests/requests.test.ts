import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import type { User } from "../src/types/auth.types";
import type { Category } from "../src/types/categories.types";
import type { RequestEvent, RequestStatus, ServiceRequest } from "../src/types/requests.types";
import type { RequestFilters } from "../src/repositories/requests.repositories";
import { generateToken } from "../src/utils/jwt";

// Bases de données en mémoire : remplacent les repositories MySQL
const store = vi.hoisted(() => ({
  users: [] as User[],
  categories: [] as Category[],
  requests: [] as ServiceRequest[],
  events: [] as RequestEvent[],
  nextId: 1,
}));

// authenticate() relit l'utilisateur en base : on simule seulement findUserById
vi.mock("../src/repositories/auth.repositories", () => ({
  AuthRepository: class {
    async findUserById(id: number) {
      return store.users.find((u) => u.id === id) ?? null;
    }
  },
}));

// Le service des demandes vérifie seulement que la catégorie existe et est une sous-catégorie
vi.mock("../src/repositories/categories.repositories", () => ({
  CategoryRepository: class {
    async getCategoryById(id: number) {
      return store.categories.find((c) => c.id === id) ?? null;
    }
  },
}));

// La visibilité d'une demande dépend aussi des propositions : ici, aucun prestataire n'en a fait
// (les propositions sont testées dans proposals.test.ts)
vi.mock("../src/repositories/proposals.repositories", () => ({
  ProposalRepository: class {
    async findByRequestAndProvider() {
      return null;
    }
  },
}));

vi.mock("../src/repositories/requests.repositories", () => ({
  RequestRepository: class {
    async findRequestById(id: number) {
      return store.requests.find((r) => r.id === id) ?? null;
    }
    async findRequests(f: RequestFilters) {
      const q = f.q?.toLowerCase();
      const all = store.requests
        .filter((r) => !f.status || r.status === f.status)
        .filter((r) => !f.clientId || r.clientId === f.clientId)
        .filter((r) => !f.categoryId || r.categoryId === f.categoryId)
        .filter((r) => !q || `${r.title} ${r.description}`.toLowerCase().includes(q))
        .filter((r) => f.budgetMax === undefined || (r.budget !== null && r.budget <= f.budgetMax))
        .reverse(); // plus récentes d'abord
      const start = (f.page - 1) * f.limit;
      return { requests: all.slice(start, start + f.limit), total: all.length };
    }
    async createRequest(data: Partial<ServiceRequest> & { clientId: number }) {
      const now = new Date();
      const req = {
        id: store.nextId++,
        location: null,
        budget: null,
        desiredDate: null,
        priority: "NORMALE",
        ...data,
        status: "OUVERTE",
        createdAt: now,
        updatedAt: now,
      } as ServiceRequest;
      store.requests.push(req);
      addEvent(req.id, data.clientId, null, "OUVERTE");
      return req;
    }
    async updateRequest(id: number, data: Partial<ServiceRequest>) {
      const req = store.requests.find((r) => r.id === id);
      if (!req) return null;
      Object.assign(req, data);
      return req;
    }
    // Même comportement que le vrai : rien ne change si le statut n'est plus "from"
    async changeStatus(id: number, from: RequestStatus, to: RequestStatus, actorId: number) {
      const req = store.requests.find((r) => r.id === id && r.status === from);
      if (!req) return false;
      req.status = to;
      addEvent(id, actorId, from, to);
      return true;
    }
    // Même règle que la vraie transaction (les propositions et réservations sont testées ailleurs)
    async cancelRequest(id: number, from: RequestStatus, actorId: number) {
      const req = store.requests.find((r) => r.id === id && r.status === from);
      if (!req) return false;
      req.status = "ANNULEE";
      addEvent(id, actorId, from, "ANNULEE");
      return true;
    }
    async findHistory(requestId: number) {
      return store.events.filter((e) => e.requestId === requestId);
    }
  },
}));

function addEvent(
  requestId: number,
  actorId: number,
  oldStatus: RequestStatus | null,
  newStatus: RequestStatus,
) {
  store.events.push({
    id: store.events.length + 1,
    requestId,
    actorId,
    oldStatus,
    newStatus,
    createdAt: new Date(),
  });
}

import { createApp } from "../src/app";

const app = createApp();

function addUser(id: number, role: User["role"]) {
  store.users.push({
    id,
    role,
    email: `user${id}@mail.com`,
    password: "hash",
    firstName: "Test",
    lastName: "User",
    city: "Rimouski",
    emailVerified: false,
    isActive: true,
    createdAt: new Date(),
  });
  return `token=${generateToken({ id, role })}`;
}

const validRequest = {
  categoryId: 2, // Plomberie (sous-catégorie de Maison)
  title: "Fuite sous l'évier",
  description: "L'eau coule sous l'évier de la cuisine depuis hier soir.",
  budget: 150,
};

// Crée une demande via l'API (comme le ferait le frontend)
async function createAs(cookie: string, data: object = validRequest) {
  const res = await request(app).post("/api/requests").set("Cookie", cookie).send(data);
  expect(res.status).toBe(201);
  return res.body.request as ServiceRequest;
}

let client: string; // Ana, id 1001
let otherClient: string; // Bob, id 1002
let provider: string;
let admin: string;

beforeEach(() => {
  store.users = [];
  store.requests = [];
  store.events = [];
  store.nextId = 1;
  store.categories = [
    { id: 1, name: "Maison", parentId: null },
    { id: 2, name: "Plomberie", parentId: 1 },
    { id: 3, name: "Électricité", parentId: 1 },
  ];
  client = addUser(1001, "CLIENT");
  otherClient = addUser(1002, "CLIENT");
  provider = addUser(1003, "PRESTATAIRE");
  admin = addUser(1004, "ADMIN");
});

describe("POST /api/requests", () => {
  it("crée une demande OUVERTE pour le client connecté, avec un premier événement d'historique", async () => {
    const res = await request(app)
      .post("/api/requests")
      .set("Cookie", client)
      .send({ ...validRequest, title: "  Fuite sous l'évier  " });

    expect(res.status).toBe(201);
    expect(res.body.request).toMatchObject({
      title: "Fuite sous l'évier", // trim
      clientId: 1001,
      status: "OUVERTE",
      priority: "NORMALE", // valeur par défaut
      budget: 150,
    });
    expect(store.events).toMatchObject([{ oldStatus: null, newStatus: "OUVERTE", actorId: 1001 }]);
  });

  it("ignore status et clientId envoyés par le client", async () => {
    const res = await request(app)
      .post("/api/requests")
      .set("Cookie", client)
      .send({ ...validRequest, status: "TERMINEE", clientId: 999 });

    expect(res.status).toBe(201);
    expect(res.body.request.status).toBe("OUVERTE");
    expect(res.body.request.clientId).toBe(1001);
  });

  it("refuse sans connexion (401) et pour un prestataire (403)", async () => {
    const anonymous = await request(app).post("/api/requests").send(validRequest);
    expect(anonymous.status).toBe(401);

    const asProvider = await request(app)
      .post("/api/requests")
      .set("Cookie", provider)
      .send(validRequest);
    expect(asProvider.status).toBe(403);
  });

  it("refuse des données invalides (400)", async () => {
    const res = await request(app)
      .post("/api/requests")
      .set("Cookie", client)
      .send({ title: "abc", description: "court", budget: -5, desiredDate: "2020-01-01" });

    expect(res.status).toBe(400);
    expect(Object.keys(res.body.errors)).toEqual(
      expect.arrayContaining(["categoryId", "title", "description", "budget", "desiredDate"]),
    );
  });

  it("refuse une catégorie inexistante ou principale (400)", async () => {
    const unknown = await request(app)
      .post("/api/requests")
      .set("Cookie", client)
      .send({ ...validRequest, categoryId: 999 });
    expect(unknown.status).toBe(400);

    const root = await request(app)
      .post("/api/requests")
      .set("Cookie", client)
      .send({ ...validRequest, categoryId: 1 });
    expect(root.status).toBe(400);
  });
});

describe("GET /api/requests (demandes ouvertes)", () => {
  it("liste les demandes ouvertes avec la pagination (prestataire)", async () => {
    await createAs(client);
    await createAs(otherClient, { ...validRequest, title: "Robinet cassé" });
    const cancelled = await createAs(client, { ...validRequest, title: "Demande annulée" });
    await request(app).post(`/api/requests/${cancelled.id}/cancel`).set("Cookie", client);

    const res = await request(app).get("/api/requests?page=1&limit=1").set("Cookie", provider);

    expect(res.status).toBe(200);
    expect(res.body.requests).toHaveLength(1);
    expect(res.body.pagination).toEqual({ page: 1, limit: 1, total: 2, totalPages: 2 });
  });

  it("applique les filtres de l'URL (mot-clé, budget, catégorie)", async () => {
    await createAs(client);
    await createAs(otherClient, {
      ...validRequest,
      categoryId: 3,
      title: "Prise électrique",
      budget: 60,
    });

    const byKeyword = await request(app).get("/api/requests?q=prise").set("Cookie", provider);
    expect(byKeyword.body.requests.map((r: ServiceRequest) => r.title)).toEqual(["Prise électrique"]);

    const byBudget = await request(app).get("/api/requests?budgetMax=100").set("Cookie", provider);
    expect(byBudget.body.requests).toHaveLength(1);

    const byCategory = await request(app).get("/api/requests?categoryId=2").set("Cookie", provider);
    expect(byCategory.body.requests.map((r: ServiceRequest) => r.title)).toEqual([
      "Fuite sous l'évier",
    ]);
  });

  it("refuse des filtres invalides (400)", async () => {
    const res = await request(app)
      .get("/api/requests?budgetMin=300&budgetMax=100")
      .set("Cookie", provider);
    expect(res.status).toBe(400);
    expect(res.body.errors).toHaveProperty("budgetMax");
  });

  it("est réservée aux prestataires et aux admins (403 pour un client)", async () => {
    const asClient = await request(app).get("/api/requests").set("Cookie", client);
    expect(asClient.status).toBe(403);

    const asAdmin = await request(app).get("/api/requests").set("Cookie", admin);
    expect(asAdmin.status).toBe(200);
  });
});

describe("GET /api/requests/mine", () => {
  it("renvoie toutes les demandes du client connecté, quel que soit leur statut", async () => {
    const mine = await createAs(client);
    await createAs(otherClient);
    await request(app).post(`/api/requests/${mine.id}/cancel`).set("Cookie", client);

    const res = await request(app).get("/api/requests/mine").set("Cookie", client);

    expect(res.status).toBe(200);
    expect(res.body.requests).toHaveLength(1);
    expect(res.body.requests[0]).toMatchObject({ id: mine.id, status: "ANNULEE" });
  });

  it("est réservée aux clients (403 pour un prestataire)", async () => {
    const res = await request(app).get("/api/requests/mine").set("Cookie", provider);
    expect(res.status).toBe(403);
  });
});

describe("GET /api/requests/:id", () => {
  it("est visible par son auteur, un prestataire (si ouverte) et l'admin", async () => {
    const { id } = await createAs(client);

    for (const cookie of [client, provider, admin]) {
      const res = await request(app).get(`/api/requests/${id}`).set("Cookie", cookie);
      expect(res.status).toBe(200);
      expect(res.body.request.id).toBe(id);
    }
  });

  it("renvoie 404 à un autre client (on ne révèle pas son existence)", async () => {
    const { id } = await createAs(client);
    const res = await request(app).get(`/api/requests/${id}`).set("Cookie", otherClient);
    expect(res.status).toBe(404);
  });

  it("renvoie 404 à un prestataire une fois la demande annulée", async () => {
    const { id } = await createAs(client);
    await request(app).post(`/api/requests/${id}/cancel`).set("Cookie", client);

    const res = await request(app).get(`/api/requests/${id}`).set("Cookie", provider);
    expect(res.status).toBe(404);
  });

  it("renvoie 404 si elle n'existe pas et 400 si l'id est invalide", async () => {
    const missing = await request(app).get("/api/requests/999").set("Cookie", client);
    expect(missing.status).toBe(404);

    const invalid = await request(app).get("/api/requests/abc").set("Cookie", client);
    expect(invalid.status).toBe(400);
    expect(invalid.body.errors).toHaveProperty("id");
  });
});

describe("PATCH /api/requests/:id", () => {
  it("modifie sa demande ouverte (null efface une valeur)", async () => {
    const { id } = await createAs(client);
    const res = await request(app)
      .patch(`/api/requests/${id}`)
      .set("Cookie", client)
      .send({ title: "Grosse fuite sous l'évier", budget: null });

    expect(res.status).toBe(200);
    expect(res.body.request).toMatchObject({ title: "Grosse fuite sous l'évier", budget: null });
  });

  it("refuse un body vide (400)", async () => {
    const { id } = await createAs(client);
    const res = await request(app).patch(`/api/requests/${id}`).set("Cookie", client).send({});
    expect(res.status).toBe(400);
  });

  it("refuse la demande d'un autre client (404) et un prestataire (403)", async () => {
    const { id } = await createAs(client);

    const asOther = await request(app)
      .patch(`/api/requests/${id}`)
      .set("Cookie", otherClient)
      .send({ title: "Titre piraté" });
    expect(asOther.status).toBe(404);

    const asProvider = await request(app)
      .patch(`/api/requests/${id}`)
      .set("Cookie", provider)
      .send({ title: "Titre piraté" });
    expect(asProvider.status).toBe(403);
  });

  it("refuse de passer dans une catégorie principale (400)", async () => {
    const { id } = await createAs(client);
    const res = await request(app)
      .patch(`/api/requests/${id}`)
      .set("Cookie", client)
      .send({ categoryId: 1 });
    expect(res.status).toBe(400);
  });

  it("refuse de modifier une demande qui n'est plus ouverte (409)", async () => {
    const { id } = await createAs(client);
    await request(app).post(`/api/requests/${id}/cancel`).set("Cookie", client);

    const res = await request(app)
      .patch(`/api/requests/${id}`)
      .set("Cookie", client)
      .send({ title: "Nouveau titre" });
    expect(res.status).toBe(409);
  });
});

describe("POST /api/requests/:id/cancel", () => {
  it("annule sa demande et l'historise", async () => {
    const { id } = await createAs(client);
    const res = await request(app).post(`/api/requests/${id}/cancel`).set("Cookie", client);

    expect(res.status).toBe(200);
    expect(res.body.request.status).toBe("ANNULEE");
    expect(store.events.at(-1)).toMatchObject({
      oldStatus: "OUVERTE",
      newStatus: "ANNULEE",
      actorId: 1001,
    });
  });

  it("refuse une deuxième annulation (409)", async () => {
    const { id } = await createAs(client);
    await request(app).post(`/api/requests/${id}/cancel`).set("Cookie", client);

    const res = await request(app).post(`/api/requests/${id}/cancel`).set("Cookie", client);
    expect(res.status).toBe(409);
  });

  it("annule une demande attribuée, mais plus une fois le service commencé (409)", async () => {
    const assigned = await createAs(client);
    store.requests.find((r) => r.id === assigned.id)!.status = "ATTRIBUEE";
    const res = await request(app).post(`/api/requests/${assigned.id}/cancel`).set("Cookie", client);
    expect(res.status).toBe(200);
    expect(store.events.at(-1)).toMatchObject({ oldStatus: "ATTRIBUEE", newStatus: "ANNULEE" });

    const started = await createAs(client);
    store.requests.find((r) => r.id === started.id)!.status = "EN_COURS";
    const refused = await request(app).post(`/api/requests/${started.id}/cancel`).set("Cookie", client);
    expect(refused.status).toBe(409);
    expect(refused.body.message).toMatch(/commencé/);
  });

  it("refuse si un autre client essaie d'annuler (404)", async () => {
    const { id } = await createAs(client);
    const res = await request(app).post(`/api/requests/${id}/cancel`).set("Cookie", otherClient);
    expect(res.status).toBe(404);
    expect(store.requests[0].status).toBe("OUVERTE");
  });
});

describe("GET /api/requests/:id/history", () => {
  it("renvoie l'historique à l'auteur et à l'admin", async () => {
    const { id } = await createAs(client);
    await request(app).post(`/api/requests/${id}/cancel`).set("Cookie", client);

    for (const cookie of [client, admin]) {
      const res = await request(app).get(`/api/requests/${id}/history`).set("Cookie", cookie);
      expect(res.status).toBe(200);
      expect(res.body.events.map((e: RequestEvent) => `${e.oldStatus}→${e.newStatus}`)).toEqual([
        "null→OUVERTE",
        "OUVERTE→ANNULEE",
      ]);
    }
  });

  it("refuse un prestataire même si la demande est ouverte (403)", async () => {
    const { id } = await createAs(client);
    const res = await request(app).get(`/api/requests/${id}/history`).set("Cookie", provider);
    expect(res.status).toBe(403);
  });
});
