import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import type { User } from "../src/types/auth.types";
import type { ServiceRequest } from "../src/types/requests.types";
import type { Proposal, ProposalStatus } from "../src/types/proposals.types";
import { generateToken } from "../src/utils/jwt";

// Bases de données en mémoire : remplacent les repositories MySQL
const store = vi.hoisted(() => ({
  users: [] as User[],
  requests: [] as ServiceRequest[],
  proposals: [] as Proposal[],
  events: [] as { requestId: number; oldStatus: string | null; newStatus: string }[],
  bookings: [] as { proposalId: number }[],
  nextId: 1,
}));

vi.mock("../src/repositories/auth.repositories", () => ({
  AuthRepository: class {
    async findUserById(id: number) {
      return store.users.find((u) => u.id === id) ?? null;
    }
  },
}));

// Le service des demandes (visibilité) n'a besoin que de findRequestById
// Notes moyennes : Paul (1003) a déjà 2 évaluations, les autres aucune
vi.mock("../src/repositories/reviews.repositories", () => ({
  ReviewRepository: class {
    async summariesForProviders(ids: number[]) {
      return new Map(ids.map((id) => [id, id === 1003 ? { average: 4.5, count: 2 } : { average: null, count: 0 }]));
    }
  },
}));

vi.mock("../src/repositories/requests.repositories", () => ({
  RequestRepository: class {
    async findRequestById(id: number) {
      return store.requests.find((r) => r.id === id) ?? null;
    }
  },
}));

vi.mock("../src/repositories/proposals.repositories", () => ({
  ProposalRepository: class {
    async findProposalById(id: number) {
      return store.proposals.find((p) => p.id === id) ?? null;
    }
    async findByRequestAndProvider(requestId: number, providerId: number) {
      return store.proposals.find((p) => p.requestId === requestId && p.providerId === providerId) ?? null;
    }
    async findByRequest(requestId: number, providerId?: number) {
      return store.proposals
        .filter((p) => p.requestId === requestId && (!providerId || p.providerId === providerId))
        .map((p) => {
          const u = store.users.find((x) => x.id === p.providerId)!;
          return { ...p, provider: { id: u.id, firstName: u.firstName, lastName: u.lastName, city: u.city } };
        });
    }
    async findByProvider(providerId: number) {
      return store.proposals
        .filter((p) => p.providerId === providerId)
        .map((p) => {
          const r = store.requests.find((x) => x.id === p.requestId)!;
          return { ...p, request: { id: r.id, title: r.title, status: r.status } };
        });
    }
    async createProposal(data: Partial<Proposal> & { requestId: number; providerId: number }) {
      const proposal = {
        id: store.nextId++,
        message: null,
        estimatedDays: null,
        ...data,
        status: "EN_ATTENTE",
        createdAt: new Date(),
      } as Proposal;
      store.proposals.push(proposal);
      return proposal;
    }
    async resubmitProposal(id: number, data: Partial<Proposal>) {
      const p = store.proposals.find((x) => x.id === id && x.status === "RETIREE");
      if (p) Object.assign(p, { message: null, estimatedDays: null, ...data, status: "EN_ATTENTE" });
      return store.proposals.find((x) => x.id === id) ?? null;
    }
    async changeStatus(id: number, from: ProposalStatus, to: ProposalStatus) {
      const p = store.proposals.find((x) => x.id === id && x.status === from);
      if (!p) return false;
      p.status = to;
      return true;
    }
    // Même règle que la vraie transaction : demande OUVERTE et proposition EN_ATTENTE, sinon rien
    async acceptProposal(proposal: Proposal, _actorId: number) {
      const req = store.requests.find((r) => r.id === proposal.requestId && r.status === "OUVERTE");
      const p = store.proposals.find((x) => x.id === proposal.id && x.status === "EN_ATTENTE");
      if (!req || !p) return false;
      req.status = "ATTRIBUEE";
      p.status = "ACCEPTEE";
      for (const other of store.proposals) {
        if (other.requestId === req.id && other.status === "EN_ATTENTE") other.status = "REFUSEE";
      }
      store.events.push({ requestId: req.id, oldStatus: "OUVERTE", newStatus: "ATTRIBUEE" });
      store.bookings.push({ proposalId: p.id });
      return true;
    }
  },
}));

import { createApp } from "../src/app";

const app = createApp();

function addUser(id: number, role: User["role"], firstName = "Test") {
  store.users.push({
    id,
    role,
    email: `user${id}@mail.com`,
    password: "hash",
    firstName,
    lastName: "User",
    city: "Rimouski",
    emailVerified: false,
    isActive: true,
    createdAt: new Date(),
  });
  return `token=${generateToken({ id, role })}`;
}

function addRequest(clientId: number, status: ServiceRequest["status"] = "OUVERTE") {
  const now = new Date();
  const req: ServiceRequest = {
    id: store.nextId++,
    clientId,
    categoryId: 2,
    title: "Fuite sous l'évier",
    description: "L'eau coule sous l'évier depuis hier soir.",
    location: null,
    budget: null,
    priority: "NORMALE",
    desiredDate: null,
    status,
    createdAt: now,
    updatedAt: now,
  };
  store.requests.push(req);
  return req;
}

// Fait une proposition via l'API (comme le ferait le frontend)
async function propose(cookie: string, requestId: number, data: object = { price: 120 }) {
  const res = await request(app).post(`/api/requests/${requestId}/proposals`).set("Cookie", cookie).send(data);
  expect(res.status).toBe(201);
  return res.body.proposal as Proposal;
}

let client: string; // Ana, auteur de la demande (id 1001)
let otherClient: string; // Bob
let paul: string; // prestataire (id 1003)
let marc: string; // prestataire (id 1004)
let admin: string;

beforeEach(() => {
  store.users = [];
  store.requests = [];
  store.proposals = [];
  store.events = [];
  store.bookings = [];
  store.nextId = 1;
  client = addUser(1001, "CLIENT", "Ana");
  otherClient = addUser(1002, "CLIENT", "Bob");
  paul = addUser(1003, "PRESTATAIRE", "Paul");
  marc = addUser(1004, "PRESTATAIRE", "Marc");
  admin = addUser(1005, "ADMIN");
});

describe("POST /api/requests/:id/proposals", () => {
  it("crée une proposition EN_ATTENTE pour le prestataire connecté", async () => {
    const { id } = addRequest(1001);
    const res = await request(app)
      .post(`/api/requests/${id}/proposals`)
      .set("Cookie", paul)
      .send({ price: 120.5, message: "  Je passe demain  ", estimatedDays: 1, providerId: 999 });

    expect(res.status).toBe(201);
    expect(res.body.proposal).toMatchObject({
      requestId: id,
      providerId: 1003, // vient du cookie, pas du corps
      price: 120.5,
      message: "Je passe demain", // trim
      estimatedDays: 1,
      status: "EN_ATTENTE",
    });
  });

  it("refuse une 2e proposition du même prestataire (409)", async () => {
    const { id } = addRequest(1001);
    await propose(paul, id);
    const res = await request(app).post(`/api/requests/${id}/proposals`).set("Cookie", paul).send({ price: 90 });
    expect(res.status).toBe(409);
  });

  it("permet de reproposer après un retrait (même proposition réactivée)", async () => {
    const { id } = addRequest(1001);
    const first = await propose(paul, id);
    await request(app).post(`/api/proposals/${first.id}/withdraw`).set("Cookie", paul);

    const again = await propose(paul, id, { price: 99 });
    expect(again).toMatchObject({ id: first.id, status: "EN_ATTENTE", price: 99 });
    expect(store.proposals).toHaveLength(1);
  });

  it("refuse sans connexion (401) et pour un client (403)", async () => {
    const { id } = addRequest(1001);
    expect((await request(app).post(`/api/requests/${id}/proposals`).send({ price: 10 })).status).toBe(401);
    const asClient = await request(app).post(`/api/requests/${id}/proposals`).set("Cookie", client).send({ price: 10 });
    expect(asClient.status).toBe(403);
  });

  it("refuse des données invalides (400)", async () => {
    const { id } = addRequest(1001);
    const res = await request(app)
      .post(`/api/requests/${id}/proposals`)
      .set("Cookie", paul)
      .send({ price: -5, estimatedDays: 0 });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.errors)).toEqual(expect.arrayContaining(["price", "estimatedDays"]));
  });

  it("renvoie 404 si la demande n'existe pas et 409 si elle n'est plus ouverte", async () => {
    const missing = await request(app).post("/api/requests/999/proposals").set("Cookie", paul).send({ price: 10 });
    expect(missing.status).toBe(404);

    const { id } = addRequest(1001, "ANNULEE");
    const closed = await request(app).post(`/api/requests/${id}/proposals`).set("Cookie", paul).send({ price: 10 });
    expect(closed.status).toBe(409);
  });
});

describe("GET /api/requests/:id/proposals", () => {
  it("l'auteur de la demande voit toutes les propositions, avec le prestataire et sa note", async () => {
    const { id } = addRequest(1001);
    await propose(paul, id);
    await propose(marc, id, { price: 95 });

    const res = await request(app).get(`/api/requests/${id}/proposals`).set("Cookie", client);

    expect(res.status).toBe(200);
    expect(res.body.proposals).toHaveLength(2);
    expect(res.body.proposals[0].provider).toEqual({
      id: 1003,
      firstName: "Paul",
      lastName: "User",
      city: "Rimouski",
      rating: { average: 4.5, count: 2 },
    });
    expect(res.body.proposals[1].provider.rating).toEqual({ average: null, count: 0 });
  });

  it("un prestataire ne voit que sa propre proposition, l'admin les voit toutes", async () => {
    const { id } = addRequest(1001);
    await propose(paul, id);
    await propose(marc, id);

    const asPaul = await request(app).get(`/api/requests/${id}/proposals`).set("Cookie", paul);
    expect(asPaul.body.proposals.map((p: Proposal) => p.providerId)).toEqual([1003]);

    const asAdmin = await request(app).get(`/api/requests/${id}/proposals`).set("Cookie", admin);
    expect(asAdmin.body.proposals).toHaveLength(2);
  });

  it("renvoie 404 à un autre client", async () => {
    const { id } = addRequest(1001);
    const res = await request(app).get(`/api/requests/${id}/proposals`).set("Cookie", otherClient);
    expect(res.status).toBe(404);
  });
});

describe("POST /api/proposals/:id/accept", () => {
  it("accepte : proposition ACCEPTEE, autres REFUSEE, demande ATTRIBUEE, historique et réservation", async () => {
    const req = addRequest(1001);
    const chosen = await propose(paul, req.id);
    const other = await propose(marc, req.id);

    const res = await request(app).post(`/api/proposals/${chosen.id}/accept`).set("Cookie", client);

    expect(res.status).toBe(200);
    expect(res.body.proposal.status).toBe("ACCEPTEE");
    expect(res.body.request.status).toBe("ATTRIBUEE");
    expect(store.proposals.find((p) => p.id === other.id)?.status).toBe("REFUSEE");
    expect(store.events).toEqual([{ requestId: req.id, oldStatus: "OUVERTE", newStatus: "ATTRIBUEE" }]);
    expect(store.bookings).toEqual([{ proposalId: chosen.id }]);
  });

  it("refuse une 2e acceptation sur la même demande (409)", async () => {
    const req = addRequest(1001);
    const first = await propose(paul, req.id);
    const second = await propose(marc, req.id);
    await request(app).post(`/api/proposals/${first.id}/accept`).set("Cookie", client);

    const res = await request(app).post(`/api/proposals/${second.id}/accept`).set("Cookie", client);
    expect(res.status).toBe(409);
    expect(store.bookings).toHaveLength(1);
  });

  it("renvoie 404 à un autre client et 403 à un prestataire", async () => {
    const req = addRequest(1001);
    const p = await propose(paul, req.id);

    expect((await request(app).post(`/api/proposals/${p.id}/accept`).set("Cookie", otherClient)).status).toBe(404);
    expect((await request(app).post(`/api/proposals/${p.id}/accept`).set("Cookie", paul)).status).toBe(403);
    expect(store.proposals[0].status).toBe("EN_ATTENTE");
  });

  it("refuse une proposition retirée (409) et un id invalide (400)", async () => {
    const req = addRequest(1001);
    const p = await propose(paul, req.id);
    await request(app).post(`/api/proposals/${p.id}/withdraw`).set("Cookie", paul);

    expect((await request(app).post(`/api/proposals/${p.id}/accept`).set("Cookie", client)).status).toBe(409);
    expect((await request(app).post("/api/proposals/abc/accept").set("Cookie", client)).status).toBe(400);
  });
});

describe("POST /api/proposals/:id/reject et /withdraw", () => {
  it("l'auteur de la demande refuse une proposition", async () => {
    const req = addRequest(1001);
    const p = await propose(paul, req.id);
    const res = await request(app).post(`/api/proposals/${p.id}/reject`).set("Cookie", client);
    expect(res.status).toBe(200);
    expect(res.body.proposal.status).toBe("REFUSEE");
    expect(store.requests[0].status).toBe("OUVERTE"); // la demande reste ouverte
  });

  it("le prestataire retire la sienne, mais pas celle d'un autre (404), ni deux fois (409)", async () => {
    const req = addRequest(1001);
    const p = await propose(paul, req.id);

    expect((await request(app).post(`/api/proposals/${p.id}/withdraw`).set("Cookie", marc)).status).toBe(404);
    const ok = await request(app).post(`/api/proposals/${p.id}/withdraw`).set("Cookie", paul);
    expect(ok.body.proposal.status).toBe("RETIREE");
    expect((await request(app).post(`/api/proposals/${p.id}/withdraw`).set("Cookie", paul)).status).toBe(409);
  });
});

describe("GET /api/proposals/mine", () => {
  it("liste les propositions du prestataire avec le titre et le statut de la demande", async () => {
    const req = addRequest(1001);
    await propose(paul, req.id);
    await propose(marc, req.id);

    const res = await request(app).get("/api/proposals/mine").set("Cookie", paul);

    expect(res.status).toBe(200);
    expect(res.body.proposals).toHaveLength(1);
    expect(res.body.proposals[0].request).toEqual({ id: req.id, title: req.title, status: "OUVERTE" });
  });

  it("est réservée aux prestataires (403 pour un client)", async () => {
    expect((await request(app).get("/api/proposals/mine").set("Cookie", client)).status).toBe(403);
  });
});

describe("Visibilité d'une demande attribuée", () => {
  it("un prestataire qui a proposé voit encore la demande, un autre non (404)", async () => {
    const req = addRequest(1001);
    const p = await propose(paul, req.id);
    await request(app).post(`/api/proposals/${p.id}/accept`).set("Cookie", client);

    expect((await request(app).get(`/api/requests/${req.id}`).set("Cookie", paul)).status).toBe(200);
    expect((await request(app).get(`/api/requests/${req.id}`).set("Cookie", marc)).status).toBe(404);
  });
});
