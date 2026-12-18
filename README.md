# CareerMatch AI — API NestJS

## Installation locale

Prévoir Node.js 22.12 ou plus récent sur la branche 22, npm et Docker Compose v2. Cloner les deux dépôts dans des répertoires voisins.

```powershell
git clone https://github.com/Fourat-Ben-Ali/career-match-ai-backend.git backend
git clone https://github.com/Fourat-Ben-Ali/career-match-ai-frontend.git frontend
Set-Location backend
Copy-Item .env.example .env
```

Dans `.env`, remplacer `POSTGRES_PASSWORD` et utiliser la même valeur dans `DATABASE_URL`. Générer également une valeur unique pour `JWT_SECRET`. Cette commande permet de générer une valeur hexadécimale, à exécuter séparément pour chaque secret.

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
npm.cmd ci
docker compose up -d --wait db
npm.cmd run migration:run
npm.cmd run start:dev
```

Vérifier `http://localhost:3000/api/v1/health`. Dans un autre terminal, aller dans `frontend`, exécuter `npm.cmd ci` puis `npm.cmd run dev`. Ouvrir `http://localhost:5173`. SMTP peut rester vide pour le parcours CV.

## Ollama local

Démarrer Ollama sur le port 11434 et lancer `ollama pull qwen3:1.7b`. Dans `.env`, régler `AI_ENABLED=true` puis redémarrer NestJS. L’IA locale fonctionne sans clé API. Le générateur reste éditable lorsque l’IA est désactivée. Vérifier la présence du modèle sur `http://127.0.0.1:11434/api/tags`.

Pour l’installation Docker légère, renseigner `OLLAMA_RUNTIME_DIR` et `OLLAMA_DATA_DIR` si les répertoires existants diffèrent des chemins sur D: donnés en exemple. Avec le runtime déjà installé dans le premier répertoire, exécuter `docker compose --profile ai up -d --build ollama`. Installer ensuite le modèle dans le conteneur avec `docker compose --profile ai exec ollama ollama pull qwen3:1.7b`. Pour la configuration GPU, ajouter `-f compose.yaml -f compose.gpu.yaml` avant `--profile`.

## Vérifications

```powershell
node node_modules/typescript/bin/tsc --noEmit --incremental false
npm.cmd test -- --runInBand
```

Exécuter `npm.cmd run build` depuis le frontend. Les preuves de remise sont détaillées dans le [backlog académique](docs/backlog-academique.md).

Pour une base de test séparée, utiliser un autre nom Compose avec `--project-name`, choisir un autre `POSTGRES_PORT` et reporter le port dans `DATABASE_URL`. Conserver les fichiers `.env` et les CV réels en dehors de Git.
