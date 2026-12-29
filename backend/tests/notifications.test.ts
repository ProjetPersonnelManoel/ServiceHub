import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import type { User } from "../src/types/auth.types";
import type { Proposal, ProposalStatus } from "../src/types/proposals.types";
import type { RequestStatus, ServiceRequest } from "../src/types/requests.types";
import type { BookingDetail } from "../src/types/bookings.types";
import type { Conversation, Message } from "../src/types/messages.types";
import { generateToken } from "../src/utils/jwt";
import { notificationStore as notes } from "./notificationStore";

// Données en mémoire : seules les méthodes utilisées par les actions testées sont simulées
const db = vi.hoisted(() => ({
  users: [] as User[],
  requests: [] as ServiceRequest[],
  proposals: [] as Proposal[],
  bookings: [] as BookingDetail[],
  conversations: [] as Conversation[],
  messages: [] as Message[],
  nextId: 100,
}));

vi.mock("../src/repositories/auth.repositories", () => ({
  AuthRepository: class {
    async findUserById(id: number) {
      return db.users.find((u) => u.id === id) ?? null;
    }
  },
}));

vi.mock("../src/repositories/requests.repositories", () => ({
  RequestRepository: class {
    async findRequestById(id: number) {
      return db.requests.find((r) => r.id === id) ?? null;
    }
    async cancelRequest(id: number) {
      const r = db.requests.find((x) => x.id === id)!;
      r.status = "ANNULEE";
      for (const p of db.proposals) if (p.requestId === id && p.status === "EN_ATTENTE") p.status = "REFUSEE";
      return true;
    }
  },
}));

vi.mock("../src/repositories/proposals.repositories", () => ({
  ProposalRepository: class {
    async findProposalById(id: number) {
      return db.proposals.find((p) => p.id === id) ?? null;
    }
    async findByRequestAndProvider(requestId: number, providerId: number) {
      return db.proposals.find((p) => p.requestId === requestId && p.providerId === providerId) ?? null;
    }
    async findByRequest(requestId: number) {
      return db.proposals.filter((p) => p.requestId === requestId);
    }
    async createProposal(data: Omit<Proposal, "id" | "status" | "createdAt" | "updatedAt">) {
      const p = { ...data, id: db.nextId++, status: "EN_ATTENTE" } as Proposal;
      db.proposals.push(p);
      return p;
    }
    async changeStatus(id: number, from: ProposalStatus, to: ProposalStatus) {
      const p = db.proposals.find((x) => x.id === id && x.status === from);
      if (p) p.status = to;
      return !!p;
    }
    async acceptProposal(proposal: Proposal) {
      for (const p of db.proposals) {
        if (p.requestId !== proposal.requestId) continue;
        if (p.id === proposal.id) p.status = "ACCEPTEE";
        else if (p.status === "EN_ATTENTE") p.status = "REFUSEE";
      }
      db.requests.find((r) => r.id === proposal.requestId)!.status = "ATTRIBUEE";
      return true;
    }
  },
}));

vi.mock("../src/repositories/reviews.repositories", () => ({
  ReviewRepository: class {
    async summariesForProviders() {
      return new Map();
    }
    async createReview(bookingId: number, rating: number, comment: string | null) {
      return { id: db.nextId++, bookingId, rating, comment, createdAt: new Date() };
    }
  },
}));

vi.mock("../src/repositories/bookings.repositories", () => ({
  BookingRepository: class {
    async findDetailById(id: number) {
      return db.bookings.find((b) => b.id === id) ?? null;
    }
    async advance(booking: BookingDetail, step: { to: BookingDetail["status"] }) {
      db.bookings.find((b) => b.id === booking.id)!.status = step.to;
      return true;
    }
  },
}));

vi.mock("../src/repositories/messages.repositories", () => ({
  MessageRepository: class {
    async findConversation(requestId: number, providerId: number) {
      return db.conversations.find((c) => c.requestId === requestId && c.providerId === providerId) ?? null;
    }
    async findOrCreateConversation(requestId: number, clientId: number, providerId: number) {
      const found = await this.findConversation(requestId, providerId);
      if (found) return found;
      const c = { id: db.nextId++, requestId, clientId, providerId, createdAt: new Date() };
      db.conversations.push(c);
      return c;
    }
    async createMessage(conversationId: number, senderId: number, content: string) {
      const m = { id: db.nextId++, conversationId, senderId, content, attachment: null, isRead: false, createdAt: new Date() };
      db.messages.push(m);
      return m;
    }
    async markRead() {}
    async findMessages(conversationId: number) {
      return db.messages.filter((m) => m.conversationId === conversationId);
    }
  },
}));

import { createApp } from "../src/app";

const app = createApp();

function addUser(id: number, role: User["role"], firstName: string, lastName: string) {
  db.users.push({
    id, role, email: `u${id}@mail.com`, password: "x", firstName, lastName, city: "Rimouski",
    emailVerified: false, isActive: true, passwordChangedAt: null, createdAt: new Date(),
  });
  return `token=${generateToken({ id, role })}`;
}

function addRequest(status: RequestStatus = "OUVERTE", title = "Fuite sous l'évier") {
  const r = {
    id: db.nextId++, clientId: 1, categoryId: 2, title, description: "…", location: null, budget: null,
    priority: "NORMALE", desiredDate: null, status, createdAt: new Date(), updatedAt: new Date(),
  } as ServiceRequest;
  db.requests.push(r);
  return r;
}

function addProposal(requestId: number, providerId: number, status: ProposalStatus = "EN_ATTENTE") {
  const p = {
    id: db.nextId++, requestId, providerId, price: 120, message: null, estimatedDays: null, status,
    createdAt: new Date(), updatedAt: new Date(),
  } as Proposal;
  db.proposals.push(p);
  return p;
}

function addBooking(status: BookingDetail["status"]) {
  const r = addRequest(status === "EN_COURS" ? "EN_COURS" : "ATTRIBUEE", "Peinture du salon");
  const p = addProposal(r.id, 3, "ACCEPTEE");
  const b = {
    id: db.nextId++, proposalId: p.id, status, startedAt: null, completedAt: null, createdAt: new Date(),
    request: { id: r.id, title: r.title, status: r.status, location: null, desiredDate: null },
    proposal: { id: p.id, price: 120, estimatedDays: null },
    client: { id: 1, firstName: "Ana", lastName: "Gagnon", city: "Rimouski" },
    provider: { id: 3, firstName: "Paul", lastName: "Tremblay", city: "Rimouski" },
    review: null,
  } as unknown as BookingDetail;
  db.bookings.push(b);
  return b;
}

const forUser = (userId: number) => notes.items.filter((n) => n.userId === userId);

let ana: string; // cliente (1)
let paul: string; // prestataire (3)
let marc: string; // prestataire (4)

beforeEach(() => {
  Object.assign(db, { users: [], requests: [], proposals: [], bookings: [], conversations: [], messages: [], nextId: 100 });
  notes.items = [];
  notes.nextId = 1;
  ana = addUser(1, "CLIENT", "Ana", "Gagnon");
  addUser(2, "CLIENT", "Bob", "Côté");
  paul = addUser(3, "PRESTATAIRE", "Paul", "Tremblay");
  marc = addUser(4, "PRESTATAIRE", "Marc", "Bouchard");
});

describe("Événements qui créent une notification", () => {
  it("nouvelle proposition → le client, avec le nom abrégé, le prix et le lien", async () => {
    const r = addRequest();
    const res = await request(app).post(`/api/requests/${r.id}/proposals`).set("Cookie", paul).send({ price: 150 });
    expect(res.status).toBe(201);
    expect(forUser(1)).toEqual([
      expect.objectContaining({
        type: "PROPOSAL_RECEIVED",
        title: "Nouvelle proposition",
        content: expect.stringMatching(/^Paul T\. propose 150,00\s\$ pour « Fuite sous l'évier »$/),
        link: `/dashboard/requests/${r.id}`,
        isRead: false,
      }),
    ]);
    expect(forUser(3)).toHaveLength(0); // pas de notification pour soi-même
  });

  it("acceptation → le retenu (acceptée) et les autres en attente (non retenue), pas les déjà refusés", async () => {
    addUser(5, "PRESTATAIRE", "Léa", "Roy");
    const r = addRequest();
    const chosen = addProposal(r.id, 3);
    addProposal(r.id, 4);
    addProposal(r.id, 5, "REFUSEE");
    expect((await request(app).post(`/api/proposals/${chosen.id}/accept`).set("Cookie", ana)).status).toBe(200);

    expect(forUser(3).map((n) => n.type)).toEqual(["PROPOSAL_ACCEPTED"]);
    expect(forUser(4).map((n) => [n.type, n.title])).toEqual([["PROPOSAL_REJECTED", "Proposition non retenue"]]);
    expect(forUser(5)).toHaveLength(0);
  });

  it("refus → le prestataire concerné", async () => {
    const r = addRequest();
    const p = addProposal(r.id, 4);
    expect((await request(app).post(`/api/proposals/${p.id}/reject`).set("Cookie", ana)).status).toBe(200);
    expect(forUser(4)).toEqual([expect.objectContaining({ type: "PROPOSAL_REJECTED", title: "Proposition refusée" })]);
  });

  it("service démarré → le client ; terminé → le prestataire", async () => {
    const b = addBooking("CONFIRMEE");
    expect((await request(app).post(`/api/bookings/${b.id}/start`).set("Cookie", paul)).status).toBe(200);
    expect(forUser(1)).toEqual([
      expect.objectContaining({ type: "BOOKING_STARTED", content: "Paul T. a commencé « Peinture du salon »" }),
    ]);

    expect((await request(app).post(`/api/bookings/${b.id}/complete`).set("Cookie", ana)).status).toBe(200);
    expect(forUser(3)).toEqual([
      expect.objectContaining({ type: "BOOKING_COMPLETED", content: "Ana G. a confirmé la fin de « Peinture du salon »" }),
    ]);
  });

  it("réservation annulée → l'AUTRE participant seulement", async () => {
    const b = addBooking("CONFIRMEE");
    expect((await request(app).post(`/api/bookings/${b.id}/cancel`).set("Cookie", paul)).status).toBe(200);
    expect(forUser(1)).toEqual([
      expect.objectContaining({ type: "BOOKING_CANCELLED", content: expect.stringContaining("Paul T. a annulé") }),
    ]);
    expect(forUser(3)).toHaveLength(0);
  });

  it("nouvel avis → le prestataire, avec la note et un lien vers sa fiche", async () => {
    const b = addBooking("TERMINEE");
    const res = await request(app).post(`/api/bookings/${b.id}/review`).set("Cookie", ana).send({ rating: 4 });
    expect(res.status).toBe(201);
    expect(forUser(3)).toEqual([
      expect.objectContaining({ type: "REVIEW_RECEIVED", title: "Nouvel avis : 4/5", link: "/dashboard/providers/3" }),
    ]);
  });

  it("demande annulée → les prestataires en attente et le retenu, pas ceux déjà refusés ou retirés", async () => {
    addUser(5, "PRESTATAIRE", "Léa", "Roy");
    addUser(6, "PRESTATAIRE", "Zoé", "Roy");
    const r = addRequest();
    addProposal(r.id, 3);
    addProposal(r.id, 4);
    addProposal(r.id, 5, "REFUSEE");
    addProposal(r.id, 6, "RETIREE");
    expect((await request(app).post(`/api/requests/${r.id}/cancel`).set("Cookie", ana)).status).toBe(200);
    expect(notes.items.map((n) => n.userId).sort()).toEqual([3, 4]);
    expect(notes.items.every((n) => n.type === "REQUEST_CANCELLED" && n.link === `/dashboard/requests/${r.id}`)).toBe(true);
  });

  it("messages : une seule notification par conversation, mise à jour, puis lue à l'ouverture du fil", async () => {
    const r = addRequest();
    const p = addProposal(r.id, 3);
    const send = (cookie: string, content: string) =>
      request(app).post(`/api/proposals/${p.id}/messages`).set("Cookie", cookie).send({ content });

    await send(paul, "Bonjour, je peux venir demain");
    await send(paul, "Ou samedi si vous préférez");
    const mine = forUser(1);
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({
      type: "NEW_MESSAGE",
      title: "Message de Paul T.",
      content: "« Fuite sous l'évier » : Ou samedi si vous préférez",
      link: `/dashboard/requests/${r.id}?discussion=${p.id}#discussion-${p.id}`,
    });

    // Ana ouvre la discussion : la notification devient lue
    await request(app).get(`/api/proposals/${p.id}/messages`).set("Cookie", ana);
    expect(forUser(1)[0].isRead).toBe(true);

    // Nouveau message après lecture : nouvelle notification
    await send(paul, "Je confirme samedi");
    expect(forUser(1).filter((n) => !n.isRead)).toHaveLength(1);
    // La réponse d'Ana prévient Paul, pas elle-même
    await send(ana, "Parfait");
    expect(forUser(3)).toHaveLength(1);
  });

  it("un message long est abrégé dans la notification", async () => {
    const r = addRequest();
    const p = addProposal(r.id, 3);
    await request(app).post(`/api/proposals/${p.id}/messages`).set("Cookie", paul).send({ content: "a".repeat(300) });
    expect(forUser(1)[0].content!.length).toBeLessThan(120);
    expect(forUser(1)[0].content).toMatch(/…$/);
  });

  it("si l'enregistrement de la notification échoue, l'action réussit quand même", async () => {
    const r = addRequest();
    const original = notes.items;
    // Simule une panne : écrire dans le tableau lève une erreur
    notes.items = new Proxy([] as typeof original, {
      get(target, prop) {
        if (prop === "push") throw new Error("base indisponible");
        return Reflect.get(target, prop);
      },
    });
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await request(app).post(`/api/requests/${r.id}/proposals`).set("Cookie", paul).send({ price: 90 });
    expect(res.status).toBe(201);
    expect(errors).toHaveBeenCalled();
    errors.mockRestore();
    notes.items = original;
  });
});

describe("API /api/notifications", () => {
  async function seed() {
    const r = addRequest();
    await request(app).post(`/api/requests/${r.id}/proposals`).set("Cookie", paul).send({ price: 100 });
    await request(app).post(`/api/requests/${r.id}/proposals`).set("Cookie", marc).send({ price: 90 });
    return r;
  }

  it("401 sans être connecté", async () => {
    expect((await request(app).get("/api/notifications")).status).toBe(401);
  });

  it("liste les siennes, la plus récente d'abord, avec le nombre de non lues", async () => {
    await seed();
    const res = await request(app).get("/api/notifications").set("Cookie", ana);
    expect(res.status).toBe(200);
    expect(res.body.unreadCount).toBe(2);
    expect(res.body.notifications.map((n: { content: string }) => n.content.split(" ")[0])).toEqual(["Marc", "Paul"]);

    const forPaul = await request(app).get("/api/notifications").set("Cookie", paul);
    expect(forPaul.body).toEqual({ notifications: [], unreadCount: 0 });
  });

  it("marquer une notification comme lue ; 404 pour celle d'un autre", async () => {
    await seed();
    const [first] = forUser(1);
    expect((await request(app).post(`/api/notifications/${first.id}/read`).set("Cookie", paul)).status).toBe(404);
    expect(first.isRead).toBe(false);

    expect((await request(app).post(`/api/notifications/${first.id}/read`).set("Cookie", ana)).status).toBe(204);
    expect(first.isRead).toBe(true);
    const res = await request(app).get("/api/notifications").set("Cookie", ana);
    expect(res.body.unreadCount).toBe(1);
  });

  it("tout marquer comme lu ne touche que les siennes", async () => {
    await seed();
    notes.items.push({ ...notes.items[0], id: 999, userId: 3, isRead: false });
    expect((await request(app).post("/api/notifications/read-all").set("Cookie", ana)).status).toBe(204);
    expect(forUser(1).every((n) => n.isRead)).toBe(true);
    expect(forUser(3)[0].isRead).toBe(false);
  });

  it("id invalide : 400", async () => {
    expect((await request(app).post("/api/notifications/abc/read").set("Cookie", ana)).status).toBe(400);
  });
});
