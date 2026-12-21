import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import type { User } from "../src/types/auth.types";
import type { RequestStatus, ServiceRequest } from "../src/types/requests.types";
import type { Proposal } from "../src/types/proposals.types";
import type { Booking, BookingDetail, BookingStatus } from "../src/types/bookings.types";
import type { BookingStep } from "../src/repositories/bookings.repositories";
import { generateToken } from "../src/utils/jwt";

// Bases de données en mémoire : remplacent les repositories MySQL
const store = vi.hoisted(() => ({
  users: [] as User[],
  requests: [] as ServiceRequest[],
  proposals: [] as Proposal[],
  bookings: [] as Booking[],
  events: [] as { requestId: number; actorId: number; oldStatus: string | null; newStatus: string }[],
  nextId: 1,
}));

vi.mock("../src/repositories/auth.repositories", () => ({
  AuthRepository: class {
    async findUserById(id: number) {
      return store.users.find((u) => u.id === id) ?? null;
    }
  },
}));

// Reconstitue la jointure du vrai repository à partir des tableaux en mémoire
function detail(b: Booking): BookingDetail {
  const p = store.proposals.find((x) => x.id === b.proposalId)!;
  const r = store.requests.find((x) => x.id === p.requestId)!;
  const person = (id: number) => {
    const u = store.users.find((x) => x.id === id)!;
    return { id: u.id, firstName: u.firstName, lastName: u.lastName, city: u.city };
  };
  return {
    ...b,
    request: { id: r.id, title: r.title, status: r.status, location: r.location, desiredDate: r.desiredDate },
    proposal: { id: p.id, price: p.price, estimatedDays: p.estimatedDays },
    client: person(r.clientId),
    provider: person(p.providerId),
    review: null,
  };
}

vi.mock("../src/repositories/bookings.repositories", () => ({
  BookingRepository: class {
    async findDetailById(id: number) {
      const b = store.bookings.find((x) => x.id === id);
      return b ? detail(b) : null;
    }
    async findDetailByRequest(requestId: number) {
      const b = store.bookings.find((x) => detail(x).request.id === requestId);
      return b ? detail(b) : null;
    }
    async findAll(status?: BookingStatus) {
      return store.bookings.map(detail).filter((d) => !status || d.status === status);
    }
    async findForUser(userId: number, status?: BookingStatus) {
      return store.bookings
        .map(detail)
        .filter((d) => d.client.id === userId || d.provider.id === userId)
        .filter((d) => !status || d.status === status);
    }
    // Même règle que la vraie transaction : les deux statuts doivent correspondre, sinon rien
    async advance(booking: BookingDetail, step: BookingStep, actorId: number) {
      const b = store.bookings.find((x) => x.id === booking.id && x.status === step.from);
      const r = store.requests.find((x) => x.id === booking.request.id && x.status === step.requestFrom);
      if (!b || !r) return false;
      Object.assign(b, { status: step.to, ...step.set });
      r.status = step.requestTo;
      store.events.push({ requestId: r.id, actorId, oldStatus: step.requestFrom, newStatus: step.requestTo });
      return true;
    }
  },
}));

vi.mock("../src/repositories/requests.repositories", () => ({
  RequestRepository: class {
    async findRequestById(id: number) {
      return store.requests.find((r) => r.id === id) ?? null;
    }
    async cancelRequest(id: number, from: RequestStatus, actorId: number) {
      const r = store.requests.find((x) => x.id === id && x.status === from);
      if (!r) return false;
      r.status = "ANNULEE";
      store.events.push({ requestId: id, actorId, oldStatus: from, newStatus: "ANNULEE" });
      for (const p of store.proposals.filter((x) => x.requestId === id)) {
        if (p.status === "EN_ATTENTE") p.status = "REFUSEE";
        const b = store.bookings.find((x) => x.proposalId === p.id && x.status === "CONFIRMEE");
        if (b) b.status = "ANNULEE";
      }
      return true;
    }
  },
}));

import { createApp } from "../src/app";

const app = createApp();

function addUser(id: number, role: User["role"], firstName: string) {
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

// Situation juste après l'acceptation : demande ATTRIBUEE, proposition ACCEPTEE, réservation CONFIRMEE
function addBooking(clientId = 1001, providerId = 1003) {
  const now = new Date();
  const req: ServiceRequest = {
    id: store.nextId++,
    clientId,
    categoryId: 2,
    title: "Fuite sous l'évier",
    description: "L'eau coule sous l'évier depuis hier soir.",
    location: "Rimouski",
    budget: 150,
    priority: "NORMALE",
    desiredDate: "2027-01-15",
    status: "ATTRIBUEE",
    createdAt: now,
    updatedAt: now,
  };
  const proposal: Proposal = {
    id: store.nextId++,
    requestId: req.id,
    providerId,
    price: 120,
    message: null,
    estimatedDays: 1,
    status: "ACCEPTEE",
    createdAt: now,
  };
  const booking: Booking = {
    id: store.nextId++,
    proposalId: proposal.id,
    status: "CONFIRMEE",
    startedAt: null,
    completedAt: null,
  };
  store.requests.push(req);
  store.proposals.push(proposal);
  store.bookings.push(booking);
  return { req, proposal, booking };
}

const post = (path: string, cookie: string) => request(app).post(path).set("Cookie", cookie);
const get = (path: string, cookie: string) => request(app).get(path).set("Cookie", cookie);

let client: string; // Ana (1001), auteure de la demande
let otherClient: string; // Bob (1002)
let paul: string; // prestataire choisi (1003)
let marc: string; // autre prestataire (1004)
let admin: string;

beforeEach(() => {
  store.users = [];
  store.requests = [];
  store.proposals = [];
  store.bookings = [];
  store.events = [];
  store.nextId = 1;
  client = addUser(1001, "CLIENT", "Ana");
  otherClient = addUser(1002, "CLIENT", "Bob");
  paul = addUser(1003, "PRESTATAIRE", "Paul");
  marc = addUser(1004, "PRESTATAIRE", "Marc");
  admin = addUser(1005, "ADMIN", "Admin");
});

describe("GET /api/bookings/:id", () => {
  it("est visible par le client, le prestataire choisi et l'admin, avec les détails", async () => {
    const { booking } = addBooking();
    for (const cookie of [client, paul, admin]) {
      const res = await get(`/api/bookings/${booking.id}`, cookie);
      expect(res.status).toBe(200);
    }
    const res = await get(`/api/bookings/${booking.id}`, client);
    expect(res.body.booking).toMatchObject({
      status: "CONFIRMEE",
      request: { title: "Fuite sous l'évier", status: "ATTRIBUEE" },
      proposal: { price: 120 },
      client: { firstName: "Ana" },
      provider: { firstName: "Paul" },
    });
    // Pas de données sensibles des comptes
    expect(res.body.booking.client.email).toBeUndefined();
  });

  it("renvoie 404 aux autres (on ne révèle pas son existence), 400 si l'id est invalide", async () => {
    const { booking } = addBooking();
    expect((await get(`/api/bookings/${booking.id}`, otherClient)).status).toBe(404);
    expect((await get(`/api/bookings/${booking.id}`, marc)).status).toBe(404);
    expect((await get("/api/bookings/999", client)).status).toBe(404);
    expect((await get("/api/bookings/abc", client)).status).toBe(400);
  });

  it("refuse sans connexion (401)", async () => {
    const { booking } = addBooking();
    expect((await request(app).get(`/api/bookings/${booking.id}`)).status).toBe(401);
  });
});

describe("GET /api/requests/:id/booking", () => {
  it("renvoie la réservation de la demande aux participants, 404 au prestataire non retenu", async () => {
    const { req, booking } = addBooking();
    const res = await get(`/api/requests/${req.id}/booking`, paul);
    expect(res.status).toBe(200);
    expect(res.body.booking.id).toBe(booking.id);
    expect((await get(`/api/requests/${req.id}/booking`, marc)).status).toBe(404);
  });

  it("renvoie 404 tant qu'aucune proposition n'est acceptée", async () => {
    expect((await get("/api/requests/999/booking", client)).status).toBe(404);
  });
});

describe("GET /api/bookings/mine", () => {
  it("renvoie les réservations du client et celles du prestataire, filtrables par statut", async () => {
    addBooking(1001, 1003);
    const second = addBooking(1002, 1003);
    second.booking.status = "TERMINEE";

    expect((await get("/api/bookings/mine", client)).body.bookings).toHaveLength(1);
    expect((await get("/api/bookings/mine", otherClient)).body.bookings).toHaveLength(1);
    expect((await get("/api/bookings/mine", paul)).body.bookings).toHaveLength(2);
    expect((await get("/api/bookings/mine", marc)).body.bookings).toHaveLength(0);

    const done = await get("/api/bookings/mine?status=TERMINEE", paul);
    expect(done.body.bookings.map((b: Booking) => b.id)).toEqual([second.booking.id]);
  });

  it("refuse un statut invalide (400) et l'admin (403)", async () => {
    expect((await get("/api/bookings/mine?status=PERDUE", client)).status).toBe(400);
    expect((await get("/api/bookings/mine", admin)).status).toBe(403);
  });
});

describe("GET /api/bookings (admin)", () => {
  it("l'admin voit toutes les réservations, filtrables par statut", async () => {
    addBooking(1001, 1003);
    const second = addBooking(1002, 1004);
    second.booking.status = "EN_COURS";

    const all = await get("/api/bookings", admin);
    expect(all.status).toBe(200);
    expect(all.body.bookings).toHaveLength(2);

    const running = await get("/api/bookings?status=EN_COURS", admin);
    expect(running.body.bookings.map((b: Booking) => b.id)).toEqual([second.booking.id]);
    expect((await get("/api/bookings?status=PERDUE", admin)).status).toBe(400);
  });

  it("est refusé aux clients et aux prestataires (403)", async () => {
    expect((await get("/api/bookings", client)).status).toBe(403);
    expect((await get("/api/bookings", paul)).status).toBe(403);
  });
});

describe("Cycle de vie : démarrer puis terminer", () => {
  it("le prestataire démarre, le client confirme la fin, et la demande suit", async () => {
    const { req, booking } = addBooking();

    const started = await post(`/api/bookings/${booking.id}/start`, paul);
    expect(started.status).toBe(200);
    expect(started.body.booking.status).toBe("EN_COURS");
    expect(started.body.booking.startedAt).toBeTruthy();
    expect(started.body.booking.request.status).toBe("EN_COURS");

    const done = await post(`/api/bookings/${booking.id}/complete`, client);
    expect(done.status).toBe(200);
    expect(done.body.booking.status).toBe("TERMINEE");
    expect(done.body.booking.completedAt).toBeTruthy();
    expect(store.requests.find((r) => r.id === req.id)!.status).toBe("TERMINEE");

    // Chaque étape est historisée sur la demande, avec son auteur
    expect(store.events).toEqual([
      { requestId: req.id, actorId: 1003, oldStatus: "ATTRIBUEE", newStatus: "EN_COURS" },
      { requestId: req.id, actorId: 1001, oldStatus: "EN_COURS", newStatus: "TERMINEE" },
    ]);
  });

  it("seul le prestataire choisi démarre (403 pour le client par son rôle, 404 pour un autre prestataire)", async () => {
    const { booking } = addBooking();
    expect((await post(`/api/bookings/${booking.id}/start`, client)).status).toBe(403);
    expect((await post(`/api/bookings/${booking.id}/start`, marc)).status).toBe(404);
    expect(booking.status).toBe("CONFIRMEE");
  });

  it("seul le client termine, et seulement un service en cours (409)", async () => {
    const { booking } = addBooking();
    expect((await post(`/api/bookings/${booking.id}/complete`, client)).status).toBe(409);

    await post(`/api/bookings/${booking.id}/start`, paul);
    expect((await post(`/api/bookings/${booking.id}/complete`, paul)).status).toBe(403);
    expect((await post(`/api/bookings/${booking.id}/complete`, otherClient)).status).toBe(404);
    expect(booking.status).toBe("EN_COURS");
  });

  it("refuse de démarrer deux fois (409)", async () => {
    const { booking } = addBooking();
    await post(`/api/bookings/${booking.id}/start`, paul);
    const res = await post(`/api/bookings/${booking.id}/start`, paul);
    expect(res.status).toBe(409);
    expect(store.events).toHaveLength(1);
  });

  it("renvoie 409 si la demande a changé entre la lecture et l'écriture", async () => {
    const { req, booking } = addBooking();
    req.status = "ANNULEE"; // incohérence simulée : la transaction ne trouve plus ATTRIBUEE
    const res = await post(`/api/bookings/${booking.id}/start`, paul);
    expect(res.status).toBe(409);
    expect(booking.status).toBe("CONFIRMEE");
  });
});

describe("POST /api/bookings/:id/cancel", () => {
  it("le client ou le prestataire annule : la réservation et la demande passent à ANNULEE", async () => {
    for (const cookie of [client, paul]) {
      const { req, booking } = addBooking();
      const res = await post(`/api/bookings/${booking.id}/cancel`, cookie);
      expect(res.status).toBe(200);
      expect(res.body.booking.status).toBe("ANNULEE");
      expect(res.body.booking.request.status).toBe("ANNULEE");
      expect(store.events.at(-1)).toMatchObject({ requestId: req.id, oldStatus: "ATTRIBUEE", newStatus: "ANNULEE" });
    }
  });

  it("refuse une fois le service commencé (409)", async () => {
    const { booking } = addBooking();
    await post(`/api/bookings/${booking.id}/start`, paul);
    const res = await post(`/api/bookings/${booking.id}/cancel`, client);
    expect(res.status).toBe(409);
    expect(booking.status).toBe("EN_COURS");
  });

  it("refuse les non-participants (404) et l'admin (403)", async () => {
    const { booking } = addBooking();
    expect((await post(`/api/bookings/${booking.id}/cancel`, otherClient)).status).toBe(404);
    expect((await post(`/api/bookings/${booking.id}/cancel`, marc)).status).toBe(404);
    expect((await post(`/api/bookings/${booking.id}/cancel`, admin)).status).toBe(403);
    expect(booking.status).toBe("CONFIRMEE");
  });
});

describe("POST /api/requests/:id/cancel d'une demande attribuée", () => {
  it("annule aussi la réservation", async () => {
    const { req, booking } = addBooking();
    const res = await post(`/api/requests/${req.id}/cancel`, client);
    expect(res.status).toBe(200);
    expect(booking.status).toBe("ANNULEE");
  });
});
