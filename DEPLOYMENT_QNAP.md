# Chants & Célébrations sur QNAP TS-464 avec Docker

Guide d’installation et d’utilisation du conteneur sur le NAS. Le déploiement n’a pas été essayé physiquement sur un TS-464; les menus de Container Station peuvent varier suivant sa version.

## Fichiers Docker

- `Dockerfile` construit l’image Linux de l’application et installe les dépendances verrouillées. Le TS-464 Intel utilise la plateforme `linux/amd64`.
- `compose.yaml` décrit le service `chants-messe`, le port 3000, le redémarrage automatique et les trois dossiers persistants.
- `.env.example` est un modèle sans secrets. Il faut le copier sous `.env` et renseigner les vraies valeurs avant le premier démarrage.
- `.dockerignore` empêche d’inclure dans l’image les fichiers locaux, les données et les secrets.
- `package.json` et `package-lock.json` déclarent les commandes et versions dont l’image a besoin.

## Préparer le NAS

1. Installer **Container Station** depuis l’App Center.
2. Dans File Station, créer un dossier partagé dédié, par exemple `Container/chants-messe`.
3. Y copier le projet nécessaire au build : `Dockerfile`, `compose.yaml`, `.dockerignore`, `.env.example`, `package.json`, `package-lock.json`, `server.js`, `public/`, `src/` et `scripts/`.
4. À côté de `compose.yaml`, créer `data/`, `storage/` et `backups/`. Pour une installation existante, réutiliser les dossiers de données existants sans les remplacer par des dossiers vides.
5. Donner au conteneur les droits de lecture/écriture nécessaires sur ces trois dossiers. La permission exacte dépend du partage et de la configuration QNAP.

## Configurer `.env` et l’adresse HTTPS

Dans File Station, copier `.env.example` sous le nom `.env` **uniquement s’il n’existe pas déjà**. Compléter le fichier au moyen d’un éditeur de texte fiable, sans publier ni transmettre son contenu.

Renseigner les paramètres réellement lus par l’application :

- `NODE_ENV` : `production`.
- `SESSION_SECRET` : valeur aléatoire privée d’au moins 48 caractères; une valeur longue issue d’un gestionnaire de mots de passe est préférable.
- `ADMIN_PASSWORD` : mot de passe unique d’au moins 12 caractères pour créer le premier compte. Après création, modifier le mot de passe depuis l’administration; la valeur de cette variable ne réinitialise pas un compte existant.
- `SITE_PASSWORD` initialise l’accès général avec un mot de passe distinct du mot de passe administrateur, d’au moins 8 caractères.
- `PORT` est facultatif et vaut 3000 par défaut. Compose et le contrôle de santé Docker suivent cette valeur.
- `PUBLIC_URL` : URL publique HTTPS réelle, par exemple la forme `https://nom-de-domaine-du-groupe` (remplacer par le domaine réellement configuré). L’application refuse les URL HTTP, locales ou de démonstration en production.
- `TIMEZONE` : fuseau IANA du groupe, normalement `Europe/Paris`.
- `PORT` : conserver `3000` dans le conteneur.
- `DATA_DIR`, `STORAGE_DIR`, `BACKUP_DIR` : conserver les valeurs du modèle. Dans le conteneur, Compose monte les dossiers correspondants sous `/app/data`, `/app/storage` et `/app/backups`.
- `BACKUP_RETENTION_DAYS` : durée de conservation appliquée aux archives gérées par le script de sauvegarde.

Ne pas mettre de secret dans ce document, dans les journaux ou dans un dépôt partagé. Le compte administrateur n’a pas de mot de passe par défaut : il est créé au premier démarrage à partir de `ADMIN_PASSWORD`.

Le proxy inverse QNAP doit présenter un certificat HTTPS valide pour le nom d’hôte de `PUBLIC_URL`, puis transmettre vers le port 3000 du NAS et conserver les en-têtes `Host` et `X-Forwarded-Proto`. Le port 3000 de l’application est en HTTP entre le proxy et le conteneur; ne pas le publier directement sur Internet. En production, Express fait confiance par défaut au proxy amont prévu par la configuration du projet.

## Construire, démarrer et vérifier

Les commandes suivantes s’exécutent sur le NAS depuis le dossier contenant `compose.yaml`, avec un terminal où `docker compose` est disponible. La création de l’application peut également se faire dans **Container Station → Applications → Créer à partir d’un fichier Compose**; sélectionner le même `compose.yaml` et le dossier du projet comme contexte de build.

Vérifier la configuration sans afficher ses valeurs :

```sh
docker compose config -q
```

Construire et démarrer :

```sh
docker compose build
docker compose up -d
docker compose ps
```

Le contrôle de santé attendu est `healthy`. Depuis un navigateur, ouvrir `https://<votre-domaine>/api/health`; la réponse attendue est `{"ok":true}`. Remplacer le texte entre chevrons par le domaine réellement configuré. Puis ouvrir `https://<votre-domaine>/`, aller dans **Administration** et se connecter avec le mot de passe initial. Aucune valeur secrète n’est fournie dans ce guide.

Les commandes de diagnostic, toujours depuis le dossier de `compose.yaml` :

```sh
docker compose logs --tail=100 chants-messe
docker compose ps
```

Pour suivre les journaux en direct :

```sh
docker compose logs -f chants-messe
```

Pour arrêter sans supprimer les données :

```sh
docker compose stop chants-messe
```

Pour redémarrer :

```sh
docker compose up -d
```

Éviter `docker compose down -v` et ne jamais supprimer `data/`, `storage/` ou `backups/` pour dépanner un conteneur.

## Où sont conservées les données

| Dossier du projet sur le NAS | Dans le conteneur | Contenu |
|---|---|---|
| `data/` | `/app/data/` | Base SQLite `application.sqlite`, préparations, chants, règles et sessions. |
| `storage/` | `/app/storage/` | Partitions PDF et fichiers associés. |
| `backups/` | `/app/backups/` | Archives ZIP complètes et manifestes de vérification. |

Ces montages sont déclarés dans `compose.yaml` : remplacer l’image ou le conteneur ne les efface pas. Une sauvegarde qui reste dans `backups/` protège contre un problème du conteneur, mais pas contre la panne du NAS; en copier régulièrement une autre sur un ordinateur ou un stockage distinct.

## Sauvegarder

Depuis le dossier du projet, alors que le service tourne :

```sh
docker compose exec -T chants-messe node scripts/backup.js
```

Le script écrit une archive `chants-messe-backup-...zip` dans `backups/`. Elle contient la base, les fichiers de stockage et leurs empreintes. Il est aussi possible de télécharger la sauvegarde depuis l’administration. Dans les deux cas, vérifier que l’archive est produite puis en conserver une copie hors du NAS.

## Restaurer une sauvegarde

Une restauration remplace les données courantes. Vérifier le nom de l’archive et s’assurer qu’une copie de sauvegarde est conservée ailleurs avant de commencer.

1. Placer l’archive complète dans `backups/`.
2. Depuis le dossier du projet sur le NAS, arrêter le service :

   ```sh
   docker compose stop chants-messe
   ```

3. Remplacer `NOM-DE-L-ARCHIVE.zip` par le nom réel du fichier :

   ```sh
   docker compose run --rm --no-deps chants-messe node scripts/restore.js /app/backups/NOM-DE-L-ARCHIVE.zip
   ```

4. Le script contrôle le manifeste, les empreintes, les PDF et l’intégrité SQLite, puis crée une sauvegarde de sécurité des données courantes lorsqu’elles existent.
5. Redémarrer et vérifier l’application :

   ```sh
   docker compose up -d
   docker compose ps
   ```

6. Vérifier `/api/health`, une préparation, une fiche et une partition PDF.

Ne restaurer ensemble que la base et les fichiers issus de la même archive complète. Ne pas interrompre le NAS pendant la restauration.

## Mettre à jour

1. Créer une sauvegarde et en copier une version hors du NAS.
2. Remplacer les fichiers du code par ceux de la nouvelle version, mais **conserver** `.env`, `data/`, `storage/` et `backups/`.
3. Depuis le dossier du projet :

   ```sh
   docker compose build
   docker compose up -d
   docker compose ps
   ```

4. Consulter les journaux si le service ne devient pas `healthy` :

   ```sh
   docker compose logs --tail=200 chants-messe
   ```

Les migrations versionnées de base s’appliquent au démarrage de la nouvelle version. Faire une sauvegarde vérifiée avant cette étape; ne pas recopier une ancienne base par-dessus la base mise à jour sans décision de restauration.

## Dépannage

- **Le service ne démarre pas** : vérifier les champs obligatoires de `.env`, les droits de `data/`, `storage/` et `backups/`, puis lire `docker compose logs --tail=100 chants-messe`.
- **Refus lié à `PUBLIC_URL`** : vérifier qu’il s’agit du vrai nom DNS public en HTTPS, et non de `localhost`, d’une adresse locale ou d’une valeur d’exemple.
- **Échec de connexion administrateur** : utiliser le mot de passe initial seulement lors de la première création du compte; ensuite, c’est le mot de passe défini dans l’administration qui est utilisé. Aucune valeur par défaut ne permet la connexion.
- **Page inaccessible alors que le conteneur tourne** : vérifier le port NAS 3000, le proxy inverse, son certificat et les en-têtes `Host` et `X-Forwarded-Proto`.
- **Partition absente après mise à jour/restauration** : vérifier que le dossier `storage/` persistant est monté et restauré avec la base correspondante.
- **Container Station n’accepte pas le fichier Compose ou `docker compose` n’existe pas dans le terminal** : cette disponibilité dépend de la version QTS/Container Station. Utiliser son écran de création d’application Compose ou consulter la documentation QNAP de la version installée; ne pas remplacer les dossiers persistants.

La recette Docker Compose a été exécutée localement avec des volumes de validation isolés. Le NAS TS-464, Container Station, les permissions du partage et le proxy HTTPS restent à vérifier sur l’équipement réel.
