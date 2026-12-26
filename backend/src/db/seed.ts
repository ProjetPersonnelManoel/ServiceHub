// Données de départ : catégories de services, comptes de démonstration et compte administrateur.
//   - Comptes de démo (clients, prestataires) : hors production, ou si SEED_TEST_USERS=true (démo Docker)
//   - Administrateur : admin@servicehub.com / motdepasse123 en développement seulement.
//     En production, il n'est créé que si ADMIN_EMAIL et ADMIN_PASSWORD sont définis (jamais de mot de passe connu)
// Lancer avec : npm run seed
// Idempotent : on peut le relancer sans créer de doublons (ce qui existe déjà est ignoré)
import "dotenv/config";
import bcrypt from "bcrypt";
import { db, closeConnection } from "./connection";
import { users } from "./schema";
import { CategoryRepository } from "../repositories/categories.repositories";
import { AuthRepository } from "../repositories/auth.repositories";

// Catégorie principale -> sous-catégories (2 niveaux maximum, comme dans le service)
const CATEGORIES: Record<string, string[]> = {
  Maison: [
    "Plomberie",
    "Électricité",
    "Peinture",
    "Menuiserie",
    "Petits travaux",
  ],
  Extérieur: ["Jardinage", "Tonte de pelouse", "Déneigement"],
  Ménage: ["Ménage à domicile", "Nettoyage après travaux", "Repassage"],
  "Cours particuliers": [
    "Mathématiques",
    "Français",
    "Anglais",
    "Musique",
    "Aide aux devoirs",
  ],
  Informatique: [
    "Dépannage informatique",
    "Création de site web",
    "Installation de logiciels",
  ],
  Déménagement: ["Aide au déménagement", "Transport d'objets", "Montage de meubles"],
  "Aide à la personne": ["Garde d'enfants", "Aide aux aînés", "Courses à domicile"],
  Animaux: ["Promenade de chiens", "Garde d'animaux", "Toilettage"],
  Événements: ["Photographie", "Traiteur", "DJ / Animation"],
  Automobile: ["Mécanique", "Lavage de voiture"],
};

// Comptes de démo : tous avec le même mot de passe, pour se connecter vite. Aucun n'est administrateur
const TEST_PASSWORD = "motdepasse123";
const TEST_USERS: Omit<typeof users.$inferInsert, "password">[] = [
  { email: "ana@servicehub.com", role: "CLIENT", firstName: "Ana", lastName: "Gagnon", city: "Rivière-du-Loup" },
  { email: "bob@servicehub.com", role: "CLIENT", firstName: "Bob", lastName: "Côté", city: "Rimouski" },
  { email: "paul@servicehub.com", role: "PRESTATAIRE", firstName: "Paul", lastName: "Tremblay", city: "Rivière-du-Loup" },
  { email: "marc@servicehub.com", role: "PRESTATAIRE", firstName: "Marc", lastName: "Bouchard", city: "Rimouski" },
];

const repo = new CategoryRepository();
const authRepo = new AuthRepository();

// Renvoie la catégorie existante, ou la crée si elle n'existe pas encore
async function findOrCreate(name: string, parentId: number | null) {
  const existing = await repo.findCategoryByNameAndParent(name, parentId);
  if (existing) return { category: existing, created: false };
  const category = await repo.createCategory({ name, parentId });
  return { category, created: true };
}

async function seedCategories() {
  let created = 0;
  let skipped = 0;
  const count = (wasCreated: boolean) => (wasCreated ? created++ : skipped++);

  for (const [parentName, children] of Object.entries(CATEGORIES)) {
    const parent = await findOrCreate(parentName, null);
    count(parent.created);

    for (const childName of children) {
      const child = await findOrCreate(childName, parent.category.id);
      count(child.created);
    }
  }

  console.log(`Catégories : ${created} créée(s), ${skipped} déjà présente(s).`);
}

const isProduction = process.env.NODE_ENV === "production";

async function seedUsers() {
  // Pas de comptes au mot de passe connu en production, sauf demande explicite (démo)
  if (isProduction && process.env.SEED_TEST_USERS !== "true") {
    console.log("Comptes de test : ignorés en production.");
    return;
  }

  const password = await bcrypt.hash(TEST_PASSWORD, 10); // même hash que l'inscription
  let created = 0;
  for (const user of TEST_USERS) {
    if (await authRepo.findUserByEmail(user.email)) continue;
    await db.insert(users).values({ ...user, password });
    created++;
  }
  console.log(
    `Comptes de test : ${created} créé(s), ${TEST_USERS.length - created} déjà présent(s). ` +
      `Mot de passe : ${TEST_PASSWORD}`,
  );
}

// Insertion directe (pas par l'inscription) : c'est la seule façon de créer un ADMIN
async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase() || (isProduction ? undefined : "admin@servicehub.com");
  const password = process.env.ADMIN_PASSWORD || (isProduction ? undefined : TEST_PASSWORD);

  if (!email || !password) {
    console.log("Administrateur : non créé (définir ADMIN_EMAIL et ADMIN_PASSWORD).");
    return;
  }
  if (isProduction && password.length < 12) {
    throw new Error("ADMIN_PASSWORD doit contenir au moins 12 caractères en production");
  }
  if (await authRepo.findUserByEmail(email)) {
    console.log(`Administrateur : ${email} existe déjà.`);
    return;
  }
  await db.insert(users).values({
    email,
    role: "ADMIN",
    firstName: "Admin",
    lastName: "ServiceHub",
    city: "Rivière-du-Loup",
    password: await bcrypt.hash(password, 10),
  });
  console.log(`Administrateur : ${email} créé.`);
}

async function seed() {
  await seedCategories();
  await seedUsers();
  await seedAdmin();
}

seed()
  .catch((error) => {
    console.error("Échec du seed :", error);
    process.exitCode = 1;
  })
  .finally(closeConnection);
