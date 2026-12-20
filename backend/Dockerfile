# Image du backend ServiceHub (Express + Drizzle)
# Deux étapes : on compile avec tous les outils, puis on ne garde que le nécessaire pour exécuter.

# ---------- Étape 1 : compilation TypeScript → JavaScript (dossier dist/) ----------
FROM node:22-slim AS build
WORKDIR /app

# Les dépendances d'abord : Docker garde cette couche en cache tant que package*.json ne change pas
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# ---------- Étape 2 : image finale, sans TypeScript, tsx, vitest… ----------
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/dist ./dist
COPY drizzle ./drizzle
COPY swagger.yml ./

# Ne pas tourner en root dans le conteneur (l'image node fournit l'utilisateur "node")
USER node
EXPOSE 3001

# À chaque démarrage : migrations (seulement les nouvelles), seed (idempotent), puis le serveur
CMD ["sh", "-c", "node dist/src/db/migrate.js && node dist/src/db/seed.js && node dist/src/server.js"]
