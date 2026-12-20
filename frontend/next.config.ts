import type { NextConfig } from "next";

// URL du backend Express (côté serveur uniquement).
// Attention : les rewrites sont calculés au BUILD. Avec Docker, BACKEND_URL doit donc
// être connu pendant "npm run build" (voir ARG dans le Dockerfile), pas seulement au lancement.
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:3001";

const nextConfig: NextConfig = {
  // Produit .next/standalone : un server.js avec seulement les dépendances utiles (image Docker légère)
  output: "standalone",

  // Le navigateur appelle /api/... sur Next, qui relaie vers Express.
  // Même origine : le cookie httpOnly est posé sur le domaine du frontend (pas de CORS).
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${BACKEND_URL}/api/:path*` }];
  },
};

export default nextConfig;
