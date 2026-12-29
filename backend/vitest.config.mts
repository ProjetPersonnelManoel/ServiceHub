import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Notifications simulées en mémoire pour tous les fichiers de test
    setupFiles: ["tests/setup.ts"],
    // Variables lues à l'import des modules (jwt.ts) : définies avant le .env
    env: {
      NODE_ENV: "test",
      JWT_SECRET: "test-secret",
      JWT_EXPIRES_IN: "1h",
      // Jamais utilisées : les repositories sont simulés, mais connection.ts exige ces variables
      DB_HOST: "localhost",
      DB_USER: "test",
      DB_PASSWORD: "test",
      DB_NAME: "servicehub_test",
    },
  },
});
