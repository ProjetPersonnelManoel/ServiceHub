import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import type { User } from "../src/types/auth.types";
import type { Conversation, Message } from "../src/types/messages.types";
import type { Proposal, ProposalStatus } from "../src/types/proposals.types";
import type { RequestStatus, ServiceRequest } from "../src/types/requests.types";
import { generateToken } from "../src/utils/jwt";

// Bases de données en mémoire : remplacent les repositories MySQL
const store = vi.hoisted(() => ({
  users: [] as User[],
  requests: [] as ServiceRequest[],
  proposals: [] as Proposal[],
  conversations: [] as Conversation[],
  messages: [] as Message[],
  nextId: 1,
}));

vi.mock("../src/repositories/auth.repositories", () => ({
  AuthRepository: class {
    async findUserById(id: number) {
      return store.users.find((u) => u.id === id) ?? null;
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
  },
}));

vi.mock("../src/repositories/messages.repositories", () => ({
  MessageRepository: class {
    async findConversation(requestId: number, providerId: number) {
      return store.conversations.find((c) => c.requestId === requestId && c.providerId === providerId) ?? null;
    }
    async findOrCreateConversation(requestId: number, clientId: number, providerId: number) {
      const existing = await this.findConversation(requestId, providerId);
      if (existing) return existing;
      const conversation = { id: store.nextId++, requestId, clientId, providerId, createdAt: new Date() };
      store.conversations.push(conversation);
      return conversation;
    }
    async findMessages(conversationId: number) {
      return store.messages.filter((m) => m.conversationId === conversationId);
    }
    async createMessage(conversationId: number, senderId: number, content: string) {
      const message = {
        id: store.nextId++, conversationId, senderId, content, attachment: null, isRead: false, createdAt: new Date(),
      };
      store.messages.push(message);
      return message;
    }
    async markRead(conversationId: number, readerId: number) {
      for (const m of store.messages) {
        if (m.conversationId === conversationId && m.senderId !== readerId) m.isRead = true;
      }
    }
    async findForUser(userId: number) {
      const name = (id: number) => {
        const u = store.users.find((x) => x.id === id)!;
        return { firstName: u.firstName, lastName: u.lastName };
      };
      return store.conversations
        .filter((c) => c.clientId === userId || c.providerId === userId)
        .map((c) => {
          const msgs = store.messages.filter((m) => m.conversationId === c.id);
          const last = msgs[msgs.length - 1];
          const proposal = store.proposals.find((p) => p.requestId === c.requestId && p.providerId === c.providerId)!;
          const req = store.requests.find((r) => r.id === c.requestId)!;
          return {
            id: c.id, clientId: c.clientId, providerId: c.providerId,
            proposalId: proposal.id, proposalStatus: proposal.status,
            request: { id: req.id, title: req.title, status: req.status },
            client: name(c.clientId), provider: name(c.providerId),
            lastMessage: { content: last.content, senderId: last.senderId, createdAt: last.createdAt },
            unread: msgs.filter((m) => m.senderId !== userId && !m.isRead).length,
          };
        });
    }
  },
}));

import { createApp } from "../src/app";

const app = createApp();

function addUser(id: number, role: User["role"], firstName: string, lastName = "Tremblay") {
  store.users.push({
    id, role, email: `user${id}@mail.com`, password: "hash", firstName, lastName,
    city: "Rimouski", emailVerified: false, isActive: true, createdAt: new Date(),
  });
  return `token=${generateToken({ id, role })}`;
}

// Une demande d'Ana (1001) et une proposition de Paul (1003) dessus
function addProposal(
  proposalStatus: ProposalStatus = "EN_ATTENTE",
  requestStatus: RequestStatus = "OUVERTE",
  providerId = 1003,
) {
  const requestId = store.nextId++;
  store.requests.push({
    id: requestId, clientId: 1001, categoryId: 2, title: `Demande ${requestId}`, description: "Description",
    location: null, budget: null, priority: "NORMALE", desiredDate: null, status: requestStatus,
    createdAt: new Date(), updatedAt: new Date(),
  } as ServiceRequest);
  const id = store.nextId++;
  store.proposals.push({
    id, requestId, providerId, price: 120, message: null, estimatedDays: null, status: proposalStatus,
    createdAt: new Date(), updatedAt: new Date(),
  } as Proposal);
  return id;
}

const thread = (proposalId: number, cookie: string) =>
  request(app).get(`/api/proposals/${proposalId}/messages`).set("Cookie", cookie);
const send = (proposalId: number, cookie: string, content: unknown = "Bonjour, êtes-vous disponible samedi ?") =>
  request(app).post(`/api/proposals/${proposalId}/messages`).set("Cookie", cookie).send({ content });

let ana: string; // cliente, autrice des demandes (1001)
let bob: string; // autre client (1002)
let paul: string; // prestataire de la proposition (1003)
let marc: string; // autre prestataire (1004)
let admin: string;

beforeEach(() => {
  store.users = [];
  store.requests = [];
  store.proposals = [];
  store.conversations = [];
  store.messages = [];
  store.nextId = 1;
  ana = addUser(1001, "CLIENT", "Ana", "Gagnon");
  bob = addUser(1002, "CLIENT", "Bob", "Côté");
  paul = addUser(1003, "PRESTATAIRE", "Paul");
  marc = addUser(1004, "PRESTATAIRE", "Marc");
  admin = addUser(1005, "ADMIN", "Admin");
});

describe("GET /api/proposals/:id/messages", () => {
  it("401 sans être connecté", async () => {
    const id = addProposal();
    expect((await request(app).get(`/api/proposals/${id}/messages`)).status).toBe(401);
  });

  it("fil vide avant le premier message, écriture permise", async () => {
    const id = addProposal();
    const res = await thread(id, ana);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ messages: [], canWrite: true });
  });

  it("404 pour un client ou un prestataire qui ne participe pas", async () => {
    const id = addProposal();
    expect((await thread(id, bob)).status).toBe(404);
    expect((await thread(id, marc)).status).toBe(404);
  });

  it("403 pour l'admin : les échanges sont privés", async () => {
    const id = addProposal();
    expect((await thread(id, admin)).status).toBe(403);
  });

  it("404 pour une proposition inexistante, 400 pour un id invalide", async () => {
    expect((await thread(999, ana)).status).toBe(404);
    expect((await thread(0, ana)).status).toBe(400);
  });

  it("ouvrir le fil marque comme lus les messages reçus, pas ceux envoyés", async () => {
    const id = addProposal();
    await send(id, paul, "Je peux passer samedi");
    await send(id, ana, "Parfait");

    const res = await thread(id, ana);
    expect(res.body.messages.map((m: Message) => [m.content, m.isRead])).toEqual([
      ["Je peux passer samedi", true],
      ["Parfait", false],
    ]);
  });
});

describe("POST /api/proposals/:id/messages", () => {
  it("le prestataire écrit, la cliente lit le même fil", async () => {
    const id = addProposal();
    const res = await send(id, paul);
    expect(res.status).toBe(201);
    expect(res.body.message).toMatchObject({ senderId: 1003, content: "Bonjour, êtes-vous disponible samedi ?" });

    const read = await thread(id, ana);
    expect(read.body.messages).toHaveLength(1);
  });

  it("une seule conversation par proposition, même après plusieurs messages", async () => {
    const id = addProposal();
    await send(id, paul);
    await send(id, ana, "Oui");
    await send(id, paul, "Merci");
    expect(store.conversations).toHaveLength(1);
    expect(store.messages).toHaveLength(3);
  });

  it("le message est nettoyé des espaces ; vide ou trop long refusé (400)", async () => {
    const id = addProposal();
    expect((await send(id, ana, "   Bonjour   ")).body.message.content).toBe("Bonjour");
    expect((await send(id, ana, "   ")).status).toBe(400);
    expect((await send(id, ana, "x".repeat(2001))).status).toBe(400);
    expect((await send(id, ana, 42)).status).toBe(400);
  });

  it("404 pour un non-participant, 403 pour l'admin", async () => {
    const id = addProposal();
    expect((await send(id, bob)).status).toBe(404);
    expect((await send(id, marc)).status).toBe(404);
    expect((await send(id, admin)).status).toBe(403);
    expect(store.messages).toHaveLength(0);
  });

  it("on peut écrire sur une proposition acceptée, même service en cours ou terminé", async () => {
    for (const status of ["ATTRIBUEE", "EN_COURS", "TERMINEE"] as const) {
      const id = addProposal("ACCEPTEE", status);
      expect((await send(id, ana)).status).toBe(201);
    }
  });

  it("409 quand la proposition n'est plus en jeu ; le fil reste lisible", async () => {
    const cases: [ProposalStatus, RequestStatus][] = [
      ["REFUSEE", "OUVERTE"],
      ["RETIREE", "OUVERTE"],
      ["REFUSEE", "ATTRIBUEE"], // un autre prestataire a été choisi
      ["ACCEPTEE", "ANNULEE"],
      ["EN_ATTENTE", "ANNULEE"],
    ];
    for (const [proposalStatus, requestStatus] of cases) {
      const id = addProposal(proposalStatus, requestStatus);
      expect((await send(id, ana)).status).toBe(409);
      const read = await thread(id, paul);
      expect(read.status).toBe(200);
      expect(read.body.canWrite).toBe(false);
    }
  });
});

describe("GET /api/conversations", () => {
  it("chacun voit ses conversations, avec l'autre participant (nom abrégé) et ses non lus", async () => {
    const first = addProposal();
    const second = addProposal("EN_ATTENTE", "OUVERTE", 1004);
    await send(first, paul, "Message de Paul");
    await send(second, marc, "Message de Marc");
    await send(second, marc, "Encore Marc");

    const res = await request(app).get("/api/conversations").set("Cookie", ana);
    expect(res.status).toBe(200);
    expect(res.body.unreadTotal).toBe(3);
    expect(res.body.conversations).toHaveLength(2);
    expect(res.body.conversations[1]).toMatchObject({
      proposalId: second,
      other: { firstName: "Marc", lastName: "T." },
      unread: 2,
      lastMessage: { content: "Encore Marc" },
    });

    // Paul ne voit que la sienne, avec Ana comme interlocutrice
    const forPaul = await request(app).get("/api/conversations").set("Cookie", paul);
    expect(forPaul.body.conversations).toHaveLength(1);
    expect(forPaul.body.conversations[0].other).toEqual({ firstName: "Ana", lastName: "G." });
    expect(forPaul.body.unreadTotal).toBe(0);
  });

  it("les non lus retombent à 0 après lecture du fil", async () => {
    const id = addProposal();
    await send(id, paul);
    await thread(id, ana);
    const res = await request(app).get("/api/conversations").set("Cookie", ana);
    expect(res.body.unreadTotal).toBe(0);
  });

  it("401 sans être connecté, 403 pour l'admin", async () => {
    expect((await request(app).get("/api/conversations")).status).toBe(401);
    expect((await request(app).get("/api/conversations").set("Cookie", admin)).status).toBe(403);
  });
});
