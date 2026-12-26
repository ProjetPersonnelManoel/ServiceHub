#!/bin/bash
# Déploiement de ServiceHub sur le serveur, lancé par GitHub Actions après chaque fusion sur main.
# À copier dans ~/deploy.sh sur le serveur (voir deploy/README.md).
set -euo pipefail
cd ~/ServiceHub

echo "Récupération de main…"
# --ff-only : refuse de fusionner si le serveur a des modifications locales (rien n'est écrasé)
git pull --ff-only --quiet origin main

echo "Construction et redémarrage des conteneurs…"
docker compose up -d --build --remove-orphans

# Supprime les anciennes images pour ne pas remplir le disque à chaque déploiement
docker image prune -f > /dev/null

echo "Déployé : $(git log --oneline -1)"
docker compose ps --format "table {{.Service}}\t{{.Status}}"
