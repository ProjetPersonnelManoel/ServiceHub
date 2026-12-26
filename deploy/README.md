# Déploiement automatique

À chaque fusion sur `main`, GitHub Actions vérifie le code puis se connecte au serveur en SSH
pour lancer `~/deploy.sh` (`git pull` puis `docker compose up -d --build`).

## Mise en place (une seule fois)

### 1. Sur le serveur

```bash
cp ~/ServiceHub/deploy/deploy.sh ~/deploy.sh && chmod 700 ~/deploy.sh

# Clé réservée à GitHub, sans phrase de passe
ssh-keygen -t ed25519 -f ~/github_deploy -N "" -C "github-actions-deploy"

# Cette clé ne peut faire qu'une chose : lancer ~/deploy.sh (pas de terminal, pas de tunnel)
echo "restrict,command=\"$HOME/deploy.sh\" $(cat ~/github_deploy.pub)" >> ~/.ssh/authorized_keys

# Empreinte du serveur, pour que GitHub vérifie qu'il parle bien à ce serveur
ssh-keyscan -t ed25519 IP_DU_SERVEUR 2>/dev/null
```

### 2. Sur GitHub

Dépôt → **Settings → Secrets and variables → Actions → New repository secret** :

| Secret | Valeur |
| --- | --- |
| `DEPLOY_HOST` | adresse IP du serveur |
| `DEPLOY_USER` | utilisateur Linux (ex. `manoel`) |
| `DEPLOY_SSH_KEY` | contenu de `~/github_deploy` (clé **privée**, lignes BEGIN/END comprises) |
| `DEPLOY_KNOWN_HOSTS` | la ligne affichée par `ssh-keyscan` |

Puis supprimer la clé privée du serveur : `rm ~/github_deploy`.

## Déployer à la main

```bash
~/deploy.sh
```
