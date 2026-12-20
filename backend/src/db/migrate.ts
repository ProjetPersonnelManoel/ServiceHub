// Applique les migrations SQL du dossier drizzle/ qui ne l'ont pas encore été.
// Même effet que "npx drizzle-kit migrate", mais sans drizzle-kit (outil de développement) :
// c'est ce que lance le conteneur Docker à chaque démarrage, avant le serveur.
// Lancer à la main avec : npm run migrate
import "dotenv/config";
import path from "path";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { db, closeConnection } from "./connection";

async function run() {
  // Dossier drizzle/ à la racine du backend : le serveur et les scripts sont lancés depuis là
  await migrate(db, { migrationsFolder: path.resolve(process.cwd(), "drizzle") });
  console.log("Migrations à jour.");
}

run()
  .catch((error) => {
    console.error("Échec des migrations :", error);
    process.exitCode = 1;
  })
  .finally(closeConnection);
