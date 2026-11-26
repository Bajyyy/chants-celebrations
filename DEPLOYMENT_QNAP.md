# Déployer Chants de messe sur un QNAP TS-464

Cette procédure utilise l’image construite à partir du projet et des dossiers persistants sur un partage QNAP. Le TS-464 est Intel x86-64; Compose cible `linux/amd64`. Le déploiement n’a pas été exécuté sur un NAS depuis cet environnement.

## 1. Préparer le QNAP

1. Installer et ouvrir **Container Station** depuis l’App Center.
2. Créer dans File Station un dossier partagé dédié, par exemple `Container/chants-messe`.
3. Copier dans ce dossier le projet complet fourni, en conservant `Dockerfile`, `compose.yaml`, `package.json`, `package-lock.json`, `server.js`, `src/`, `scripts/` et `public/`.
4. Créer à côté de `compose.yaml` les dossiers persistants `data`, `storage` et `backups`. Ils sont montés depuis l’hôte et ne sont pas supprimés avec le conteneur.
5. Vérifier que le compte exécutant le conteneur a le droit de lecture/écriture sur ces trois dossiers. Les permissions initiales dépendent du partage et de la configuration QNAP.

## 2. Créer les secrets et la configuration

Sur un poste Windows de confiance, générer un secret aléatoire de 48 octets (96 caractères hexadécimaux) :

```powershell
$bytes = New-Object byte[] 48
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
[BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
```

Créer un mot de passe administrateur unique de 12 caractères minimum, idéalement avec un gestionnaire de mots de passe. Ne pas utiliser les valeurs de démonstration ni inscrire les secrets dans le projet ou dans un rapport.

Dans le dossier du NAS, copier `.env.example` sous le nom `.env`, puis remplir les valeurs suivantes :

```dotenv
NODE_ENV=production
PORT=3000
SESSION_SECRET=<secret aléatoire de 96 caractères hexadécimaux>
ADMIN_PASSWORD=<mot de passe administrateur fort>
PUBLIC_URL=https://<nom-d-hote-HTTPS-du-NAS>
TIMEZONE=Europe/Paris
DATA_DIR=/app/data
STORAGE_DIR=/app/storage
BACKUP_DIR=/app/backups
BACKUP_RETENTION_DAYS=30
TRUST_PROXY=1
```

Remplacer les deux valeurs entre chevrons. `PUBLIC_URL` doit être le vrai nom d’hôte HTTPS, pas `localhost`, `.example`, ni une URL en HTTP. Restreindre l’accès au fichier `.env`. Le serveur refuse le démarrage avec des secrets absents/faibles, un premier mot de passe invalide ou une URL de démonstration.

Le compte admin est créé une seule fois au premier démarrage. Après sa création, `ADMIN_PASSWORD` dans `.env` ne remplace pas le hash déjà enregistré. Les changements ultérieurs se font depuis l’administration.

## 3. Construire et démarrer dans Container Station

1. Dans Container Station, ouvrir **Applications** puis **Créer** (le libellé peut varier selon la version de Container Station).
2. Choisir la création à partir d’un fichier Compose et sélectionner le `compose.yaml` copié dans `Container/chants-messe`.
3. Vérifier que le contexte de build est le dossier contenant ce Compose et le `Dockerfile`.
4. Créer/déployer l’application et attendre la fin de la construction de l’image.
5. Vérifier que le conteneur `chants-messe` est « en cours d’exécution » et que le contrôle de santé est vert.
6. Vérifier depuis un navigateur `https://<nom-d-hote>/api/health`. La réponse attendue est `{"ok":true}`.

Le port hôte `3000` est publié par Compose. Ne pas l’exposer à Internet en HTTP : placer un proxy inverse HTTPS devant l’application, installer un certificat valide, et transmettre les en-têtes `Host` et `X-Forwarded-Proto`. Dans QTS, configurer le proxy inverse pour transmettre le trafic HTTPS vers le port 3000 du NAS. `TRUST_PROXY=1` suppose un unique proxy immédiatement en amont. L’accès direct en HTTP à l’application de production est refusé (sauf endpoint de santé).

Ouvrir ensuite `https://<nom-d-hote>/`, choisir l’administration et se connecter avec le mot de passe configuré pour le premier démarrage. Changer ce mot de passe après connexion si nécessaire.

## 4. Données et sauvegardes

- Base persistante : dossier hôte `data/`.
- Partitions PDF : dossier hôte `storage/`.
- Archives sauvegardées : dossier hôte `backups/`.
- Ne jamais supprimer ces dossiers lors d’une mise à jour ou de la suppression/recréation d’une application.

Depuis la page d’administration, télécharger une sauvegarde ZIP complète et la conserver sur un poste ou un emplacement de sauvegarde distinct. Le ZIP contient la base, les fichiers de stockage et un manifeste de vérification. Pour générer une archive récurrente dans le dossier hôte monté, exécuter la tâche Docker `node scripts/backup.js` avec l’application/son environnement, ou programmer cette commande via l’outil de tâches Container Station/QTS. Les archives `backups/` restent hors conteneur mais sur le NAS : les recopier régulièrement hors NAS.

Commande à exécuter depuis le dossier de l’application lorsque le conteneur tourne :

```sh
docker compose exec -T chants-messe node scripts/backup.js
```

Avant une mise à jour et selon la fréquence d’utilisation, télécharger une sauvegarde administrative ou exécuter la tâche de sauvegarde, puis vérifier que le fichier ZIP est présent dans `backups/`/sur l’emplacement externe.

## 5. Restaurer une sauvegarde

1. Arrêter le conteneur `chants-messe` dans Container Station.
2. Placer l’archive vérifiée dans le dossier hôte `backups/`.
3. Depuis une console Docker/Compose du NAS, dans le dossier de l’application, exécuter (remplacer le nom d’archive) :

   ```sh
   docker compose run --rm --no-deps chants-messe node scripts/restore.js /app/backups/chants-messe-backup-AAAAMMJJTHHMMSSZ.zip
   ```

4. Le script vérifie le ZIP, les empreintes, les partitions PDF et l’intégrité SQLite. Il sauvegarde l’état courant s’il existe, puis restaure ensemble la base et les partitions.
5. Redémarrer l’application dans Container Station. Vérifier `/api/health`, l’ouverture d’une préparation, le téléchargement d’une partition et la connexion administrateur.

Ne pas restaurer une base isolée sans les partitions correspondantes : utiliser l’archive complète.

## 6. Mettre à jour

1. Télécharger une sauvegarde complète hors du NAS.
2. Remplacer les fichiers de l’application par la nouvelle version, en conservant `.env`, `data/`, `storage/` et `backups/`.
3. Dans Container Station, reconstruire/redéployer l’application depuis `compose.yaml`.
4. Vérifier l’état de santé, la connexion admin, une fiche de chant, une partition et une préparation partagée.

Avec Docker Compose en ligne de commande, depuis le dossier de l’application :

```sh
docker compose build --pull
docker compose up -d
docker compose logs --tail=200 chants-messe
```

`docker compose down` n’est pas requis pour mettre à jour. Ne pas utiliser `docker compose down -v`, car les volumes nommés ne sont pas la stratégie de stockage utilisée ici et cette commande est inutilement risquée.

## Dépannage

- Démarrage refusé : vérifier `SESSION_SECRET`, `ADMIN_PASSWORD` (uniquement au premier démarrage) et `PUBLIC_URL`.
- `/api/health` inaccessible : vérifier le port 3000, le statut du conteneur et les journaux Container Station.
- Erreur d’écriture SQLite/PDF : corriger les permissions de `data/`, `storage/` et `backups/` sur le partage.
- Boucle ou refus HTTPS : vérifier le certificat, les en-têtes transmis par le proxy inverse et `TRUST_PROXY`.
- Journaux : **Container Station → Applications → chants-messe → Journaux**.
