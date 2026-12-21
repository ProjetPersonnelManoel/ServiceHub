import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import type { User } from "../src/types/auth.types";
import type { BookingDetail, BookingStatus } from "../src/types/bookings.types";
import type { Review } from "../src/types/reviews.types";
import { generateToken } from "../src/utils/jwt";

// Bases de données en mémoire : remplacent les repositories MySQL
const store = vi.hoisted(() => ({
  users: [] as User[],
  bookings: [] as BookingDetail[],
  reviews: [] as Review[],
  nextId: 1,
}));

vi.mock("../src/repositories/auth.repositories", () => ({
  AuthRepository: class {
    async findUserById(id: number) {
      return store.users.find((u) => u.id === id) ?? null;
    }
  },
}));

// La réservation renvoie son évaluation, comme le LEFT JOIN du vrai repository
vi.mock("../src/repositories/bookings.repositories", () => ({
  BookingRepository: class {
    async findDetailById(id: number) {
      const b = store.bookings.find((x) => x.id === id);
      if (!b) return null;
      const r = store.reviews.find((x) => x.bookingId === id);
      return { ...b, review: r ? { id: r.id, rating: r.rating, comment: r.comment, createdAt: r.createdAt } : null };
    }
  },
}));

vi.mock("../src/repositories/reviews.repositories", () => ({
  ReviewRepository: class {
    async createReview(bookingId: number, rating: number, comment: string | null) {
      const review = { id: store.nextId++, bookingId, rating, comment, createdAt: new Date() };
      store.reviews.push(review);
      return review;
    }
    async findByProvider(providerId: number) {
      return store.reviews
        .map((r) => ({ r, b: store.bookings.find((b) => b.id === r.bookingId)! }))
        .filter(({ b }) => b.provider.id === providerId)
        .map(({ r, b }) => ({
          ...r,
          client: { firstName: b.client.firstName, lastName: b.client.lastName },
          request: { id: b.request.id, title: b.request.title },
        }));
    }
    async summaryForProvider(providerId: number) {
      const ratings = (await this.findByProvider(providerId)).map((r) => r.rating);
      if (!ratings.length) return { average: null, count: 0 };
      return { average: ratings.reduce((a, b) => a + b, 0) / ratings.length, count: ratings.length };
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

const person = (id: number) => {
  const u = store.users.find((x) => x.id === id)!;
  return { id: u.id, firstName: u.firstName, lastName: u.lastName, city: u.city };
};

function addBooking(status: BookingStatus = "TERMINEE", clientId = 1001, providerId = 1003) {
  const id = store.nextId++;
  const booking: BookingDetail = {
    id, proposalId: id, status, startedAt: null, completedAt: null,
    request: { id, title: `Demande ${id}`, status: "TERMINEE", location: null, desiredDate: null },
    proposal: { id, price: 120, estimatedDays: null },
    client: person(clientId),
    provider: person(providerId),
    review: null,
  };
  store.bookings.push(booking);
  return booking;
}

const review = (bookingId: number, cookie: string, body: object = { rating: 5, comment: "Travail impeccable" }) =>
  request(app).post(`/api/bookings/${bookingId}/review`).set("Cookie", cookie).send(body);

let ana: string; // cliente (1001)
let bob: string; // autre client (1002)
let paul: string; // prestataire (1003)
let admin: string;

beforeEach(() => {
  store.users = [];
  store.bookings = [];
  store.reviews = [];
  store.nextId = 1;
  ana = addUser(1001, "CLIENT", "Ana", "Gagnon");
  bob = addUser(1002, "CLIENT", "Bob", "Côté");
  paul = addUser(1003, "PRESTATAIRE", "Paul");
  addUser(1004, "PRESTATAIRE", "Marc");
  admin = addUser(1005, "ADMIN", "Admin");
});

describe("POST /api/bookings/:id/review", () => {
  it("la cliente note le prestataire après un service terminé (201)", async () => {
    const booking = addBooking();
    const res = await review(booking.id, ana);
    expect(res.status).toBe(201);
    expect(res.body.review).toMatchObject({ bookingId: booking.id, rating: 5, comment: "Travail impeccable" });
  });

  it("un commentaire vide est enregistré comme null", async () => {
    const booking = addBooking();
    const res = await review(booking.id, ana, { rating: 4, comment: "   " });
    expect(res.status).toBe(201);
    expect(res.body.review.comment).toBeNull();
  });

  it("refuse une deuxième évaluation (409)", async () => {
    const booking = addBooking();
    await review(booking.id, ana);
    const res = await review(booking.id, ana, { rating: 1 });
    expect(res.status).toBe(409);
    expect(store.reviews).toHaveLength(1);
  });

  it("refuse tant que le service n'est pas terminé (409)", async () => {
    for (const status of ["CONFIRMEE", "EN_COURS", "ANNULEE"] as const) {
      const res = await review(addBooking(status).id, ana);
      expect(res.status).toBe(409);
    }
    expect(store.reviews).toHaveLength(0);
  });

  it("refuse le prestataire (403), un autre client (404) et une réservation inconnue (404)", async () => {
    const booking = addBooking();
    expect((await review(booking.id, paul)).status).toBe(403);
    expect((await review(booking.id, bob)).status).toBe(404);
    expect((await review(999, ana)).status).toBe(404);
    expect((await review(booking.id, admin)).status).toBe(403);
  });

  it("valide la note et le commentaire (400)", async () => {
    const booking = addBooking();
    for (const body of [{}, { rating: 0 }, { rating: 6 }, { rating: 4.5 }, { rating: "5" }, { rating: 5, comment: "x".repeat(1001) }]) {
      expect((await review(booking.id, ana, body)).status).toBe(400);
    }
    expect(store.reviews).toHaveLength(0);
  });
});

describe("GET /api/providers/:id/reviews", () => {
  it("renvoie la note moyenne et les évaluations, nom du client abrégé", async () => {
    await review(addBooking().id, ana, { rating: 5, comment: "Parfait" });
    await review(addBooking("TERMINEE", 1002).id, bob, { rating: 4 });

    const res = await request(app).get("/api/providers/1003/reviews").set("Cookie", ana);
    expect(res.status).toBe(200);
    expect(res.body.provider).toEqual({ id: 1003, firstName: "Paul", lastName: "Tremblay", city: "Rimouski" });
    expect(res.body.summary).toEqual({ average: 4.5, count: 2 });
    expect(res.body.reviews).toHaveLength(2);
    expect(res.body.reviews[0].client).toEqual({ firstName: "Ana", lastName: "G." });
    expect(res.body.provider.email).toBeUndefined();
  });

  it("un prestataire sans évaluation a une moyenne null", async () => {
    const res = await request(app).get("/api/providers/1004/reviews").set("Cookie", paul);
    expect(res.body.summary).toEqual({ average: null, count: 0 });
    expect(res.body.reviews).toEqual([]);
  });

  it("404 si l'utilisateur n'est pas un prestataire, 400 si l'id est invalide, 401 sans connexion", async () => {
    expect((await request(app).get("/api/providers/1001/reviews").set("Cookie", ana)).status).toBe(404);
    expect((await request(app).get("/api/providers/999/reviews").set("Cookie", ana)).status).toBe(404);
    expect((await request(app).get("/api/providers/abc/reviews").set("Cookie", ana)).status).toBe(400);
    expect((await request(app).get("/api/providers/1003/reviews")).status).toBe(401);
  });
});
