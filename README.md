# ServiceHub

Plateforme de mise en relation entre des personnes qui ont besoin d'un service (plomberie, électricité, informatique…) et des prestataires capables de le réaliser.

Un client publie une demande, les prestataires envoient leurs propositions, le client choisit, le service est suivi jusqu'à la fin, puis le client évalue le prestataire.

![Une demande et les propositions reçues, avec la note de chaque prestataire](docs/screenshots/propositions.png)

## Fonctionnalités

**Client**
- Publier, modifier et annuler une demande (catégorie, budget, lieu, date souhaitée, priorité)
- Comparer les propositions reçues : prix, délai, message et note moyenne de chaque prestataire
- Accepter une proposition, suivre la réservation, confirmer la fin du service
- Évaluer le prestataire (1 à 5 étoiles et commentaire)

**Prestataire**
- Parcourir les demandes ouvertes, avec recherche et filtres (catégorie, lieu, budget, priorité)
- Envoyer, suivre et retirer ses propositions
- Démarrer le service une fois choisi
- Remplir une fiche publique : présentation, expérience, tarif horaire, disponibilités, services proposés

**Administrateur**
- Gérer l'arbre des catégories de services
- Voir toutes les réservations de la plateforme

**Pour tous** : inscription, connexion, modification du profil et du mot de passe, historique horodaté de chaque demande.

## Captures

| Suivi d'une réservation | Fiche d'un prestataire |
| --- | --- |
| ![Réservation en cours](docs/screenshots/reservation.png) | ![Fiche prestataire et évaluations](docs/screenshots/fiche-prestataire.png) |
| **Mes demandes (filtres)** | **Mode sombre** |
| ![Liste des demandes](docs/screenshots/demandes.png) | ![Mes réservations en mode sombre](docs/screenshots/sombre.png) |

## Stack

| Partie | Technologies |
| --- | --- |
| Frontend | Next.js 16 (App Router, Server Components), React 19, TypeScript, Tailwind CSS 4 |
| Backend | Node.js, Express 5, TypeScript, Drizzle ORM, Zod 4 |
| Base de données | MariaDB (compatible MySQL), migrations Drizzle |
| Sécurité | JWT en cookie httpOnly, bcrypt, Helmet, CORS, limitation des tentatives de connexion |
| Qualité | Vitest + Supertest (124 tests), documentation OpenAPI / Swagger, ESLint |
| Déploiement | Docker, Docker Compose |

## Démarrage rapide avec Docker

Prérequis : [Docker Desktop](https://www.docker.com/products/docker-desktop/).

```bash
git clone https://github.com/ProjetPersonnelManoel/ServiceHub.git
cd ServiceHub
cp .env.example .env      # puis changer les mots de passe et JWT_SECRET
docker compose up --build
```

Ouvrir **http://localhost:3000**. Au démarrage, le backend applique les migrations et crée les catégories et des comptes de démonstration :

| Email | Rôle | Mot de passe |
| --- | --- | --- |
| `ana@servicehub.com` | Client | `motdepasse123` |
| `bob@servicehub.com` | Client | `motdepasse123` |
| `paul@servicehub.com` | Prestataire | `motdepasse123` |
| `marc@servicehub.com` | Prestataire | `motdepasse123` |
| `admin@servicehub.com` | Administrateur | `motdepasse123` |

`docker compose down` arrête tout (les données sont gardées), `docker compose down -v` efface aussi la base.

## Développement local

Prérequis : Node.js 22+, MariaDB ou MySQL.

**Backend** (API sur http://localhost:3001)

```bash
cd backend
npm install
cp .env.example .env     # renseigner l'accès à la base et JWT_SECRET
npm run migrate          # crée les tables
npm run seed             # catégories et comptes de démonstration
npm run dev
```

La documentation Swagger est disponible en développement sur **http://localhost:3001/swagger**.

**Frontend** (http://localhost:3000)

```bash
cd frontend
npm install
cp .env.example .env.local   # BACKEND_URL=http://localhost:3001
npm run dev
```

> Docker et `npm run dev` utilisent les mêmes ports (3000 et 3001) : lancer l'un ou l'autre, pas les deux.

**Tests**

```bash
cd backend
npm test
```

## Architecture

```
Navigateur ──► Next.js (pages rendues côté serveur, /api/* relayé) ──► Express ──► MariaDB
```

Le navigateur ne parle qu'au serveur Next.js : les appels `/api/*` sont relayés vers Express, donc le cookie de session reste sur le même domaine et n'est jamais lisible en JavaScript.

Côté backend, chaque requête traverse des couches qui ont chacune un seul rôle :

```
routes → middlewares (authentification, rôle, validation Zod) → controller → service → repository → base
```

| Couche | Rôle |
| --- | --- |
| `routes/` | Déclare les endpoints et les middlewares de chacun |
| `controllers/` | Lit la requête, renvoie la réponse HTTP |
| `services/` | Règles métier : qui a le droit de faire quoi, transitions de statut |
| `repositories/` | Requêtes SQL (Drizzle), transactions |
| `validation/` | Schémas Zod, d'où sont aussi déduits les types TypeScript |

```
backend/
├── src/
│   ├── routes/ controllers/ services/ repositories/
│   ├── validation/      # schémas Zod
│   ├── middlewares/     # authentification, validation, limitation, erreurs
│   ├── db/              # schéma Drizzle, connexion, migrations, seed
│   └── types/ utils/
├── drizzle/             # migrations SQL
├── tests/               # tests Vitest + Supertest
└── swagger.yml
frontend/
├── app/                 # pages (connexion, inscription, tableau de bord)
├── components/          # composants réutilisables (formulaires, badges, étoiles)
└── lib/                 # appels à l'API, session, formatage, types
```

## Choix techniques

- **Transactions avec garde de statut.** Accepter une proposition modifie quatre tables d'un coup (demande, propositions, réservation, historique). Chaque `UPDATE` vérifie le statut attendu (`WHERE status = 'OUVERTE'`) : si deux clics arrivent en même temps, un seul réussit et l'autre reçoit une erreur 409, sans rien laisser à moitié fait.
- **Cycle de vie explicite.** Les transitions autorisées sont déclarées dans une table (`OUVERTE → ATTRIBUEE → EN_COURS → TERMINEE`, ou `ANNULEE`) et chaque changement est historisé avec son auteur.
- **404 plutôt que 403.** Une ressource qu'un utilisateur n'a pas le droit de voir répond « introuvable », pour ne pas révéler qu'elle existe.
- **Une seule source de vérité pour les entrées.** Les schémas Zod valident les requêtes et produisent les types TypeScript utilisés par le reste du code.
- **Agrégats en une requête.** La note moyenne de chaque prestataire est calculée en un seul `GROUP BY`, pas une requête par proposition.
- **Dates en UTC.** La session MariaDB est forcée en UTC pour que les dates écrites par la base et par Node concordent, quel que soit le fuseau du serveur.

## Feuille de route

| Version | Contenu | État |
| --- | --- | --- |
| V1 | Comptes, profil, catégories, demandes, propositions, réservations | Terminée |
| V2 | Messagerie entre client et prestataire | À venir |
| V3 | Notifications | À venir |
| V4 | Évaluations des prestataires | Terminée (en avance) |
| V5 | Administration | En partie (catégories, réservations) |
| V6 | Temps réel | À venir |
| V7 | Paiements | À venir |
| V8 | Application mobile (Flutter) | En cours |
