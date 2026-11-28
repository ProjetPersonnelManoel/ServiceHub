# ServiceHub

Plateforme de mise en relation entre des personnes qui ont besoin d'un service et des prestataires capables de le réaliser.

> **Statut :** en développement, par versions. La V1 (comptes et catégories) est en cours ; les demandes et propositions arrivent ensuite.

## Stack

| Partie | Technologies |
| --- | --- |
| Backend | TypeScript, Node.js, Express 5, Drizzle ORM, MySQL, Zod, JWT (cookie httpOnly), bcrypt |
| Frontend | TypeScript, Next.js 16 (App Router), React 19, Tailwind CSS |
| Qualité | Vitest (tests d'intégration de l'API), documentation Swagger / OpenAPI, ESLint |
| Sécurité | Helmet, CORS avec origine explicite, rate limiting sur la connexion et les routes sensibles |

## Ce qui fonctionne

- **Authentification** : inscription (avec ville obligatoire), connexion, déconnexion, profil courant (`/me`), changement de mot de passe
- **Rôles** : `CLIENT`, `PRESTATAIRE`, `ADMIN`, avec middleware d'autorisation
- **Catégories de services** : arbre à 2 niveaux, lecture publique, création/modification/suppression réservées aux administrateurs, seed de données de départ
- **Frontend** : pages de connexion, d'inscription, tableau de bord et changement de mot de passe
- **Base de données** : schéma complet déjà modélisé (demandes, propositions, réservations, messages, avis, notifications, signalements, historique des statuts)

## Architecture du backend

Chaque requête traverse des couches séparées, chacune avec un seul rôle :

```
routes → middlewares (auth, validation Zod, rate limit) → controllers → services → repositories → base de données
```

- **Controllers** : lisent la requête et renvoient la réponse HTTP
- **Services** : logique métier
- **Repositories** : accès à la base de données (Drizzle)
- **Erreurs** : une classe `AppError` et un middleware central qui uniformisent les réponses d'erreur

```
backend/
├── src/
│   ├── routes/          # définition des endpoints
│   ├── middlewares/     # auth, validation, rate limit, erreurs
│   ├── controllers/
│   ├── services/
│   ├── repositories/
│   ├── Validation/      # schémas Zod
│   ├── db/              # schéma Drizzle, connexion, seed
│   └── utils/           # JWT, cookie, AppError
├── drizzle/             # migrations SQL
├── tests/               # tests Vitest
└── swagger.yml
frontend/
├── app/                 # pages (auth, dashboard)
├── components/          # composants de formulaire réutilisables
└── lib/                 # client API, session, types
```

## Lancer le projet

**Prérequis :** Node.js 20+, un serveur MySQL.

### Backend

```bash
cd backend
npm install
```

Créer `backend/.env` :

```env
PORT=3001
NODE_ENV=development
DB_HOST=localhost
DB_PORT=3306
DB_USER=utilisateur
DB_PASSWORD=motdepasse
DB_NAME=servicehub_api
JWT_SECRET=une-longue-chaine-aleatoire
CORS_ORIGIN=http://localhost:3000
```

```bash
npx drizzle-kit migrate   # crée les tables
npm run seed              # ajoute les catégories de départ
npm run dev               # API sur http://localhost:3001
npm test                  # lance les tests
```

En mode développement, la documentation Swagger est disponible sur `http://localhost:3001/swagger`.

### Frontend

```bash
cd frontend
npm install
cp .env.example .env.local   # BACKEND_URL=http://localhost:3001
npm run dev                  # http://localhost:3000
```

## Feuille de route

| Version | Contenu | État |
| --- | --- | --- |
| V1 | Inscription, connexion, profil, catégories, demandes, propositions | En cours |
| V2 | Messagerie | À venir |
| V3 | Notifications | À venir |
| V4 | Évaluations | À venir |
| V5 | Administration | À venir |
| V6 | Temps réel | À venir |
| V7 | Paiements | À venir |
| V8 | Application mobile (Flutter) | À venir |
