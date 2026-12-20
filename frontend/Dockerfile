# Image du frontend ServiceHub (Next.js, mode "standalone")

# ---------- Étape 1 : build Next.js ----------
FROM node:22-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# Adresse du backend vue depuis le conteneur frontend (nom du service dans docker-compose).
# Nécessaire dès le build : Next.js y calcule les rewrites /api/* → backend
ARG BACKEND_URL=http://backend:3001
ENV BACKEND_URL=$BACKEND_URL
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ---------- Étape 2 : image finale ----------
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
# Écouter sur toutes les interfaces, sinon le serveur n'est pas joignable depuis l'extérieur du conteneur
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

# standalone contient server.js et le strict nécessaire de node_modules ;
# les fichiers statiques (CSS, JS du navigateur, public/) sont à copier à part
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public

USER node
EXPOSE 3000
CMD ["node", "server.js"]
