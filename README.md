# Chants & Célébrations

Application web responsive pour consulter une bibliothèque de chants, préparer et partager une messe, administrer les contenus et exporter les partitions. La [carte du projet](ARCHITECTURE.md) explique à quoi servent les principaux fichiers.

## Fonctionnalités

- Interface SGDF responsive, avec bibliothèque en cartes, guide liturgique, page Geste, fiches de chant et administration.
- Recherche accent-insensible, filtres par catégorie et fiches détaillées avec paroles, partition PDF et lien audio.
- Accès directs Audio/PDF/Paroles depuis la préparation, la bibliothèque et le récapitulatif; les ressources absentes sont signalées sans lien actif.
- Préparations partagées par URL : création, enregistrement à chaque étape, réouverture, modification, suppression et gestion des conflits de révision.
- Calendrier liturgique général français avec saisons, cycles, fêtes et solennités calculables. Les propres locaux inconnus restent signalés comme incertains.
- Règles administrables avec les statuts recommandé, déconseillé et incompatible; seules les règles publiées sont appliquées.
- Célébrations exceptionnelles soumises à validation administrative.
- Export ZIP des partitions et de `Paroles.docx`. Une partition manquante ou illisible bloque l’export. Le compteur de chaque chant augmente après un envoi complet du ZIP.
- Gestion des chants, catégories, règles locales et officielles, sauvegardes et mots de passe. Le formulaire de chant propose une recherche d’auteur, de vidéo et de paroles avec validation explicite.
- 251 fiches de référence et 226 partitions PDF. Deux fiches conservent uniquement leur lien de partition externe. Le détail des contenus est dans [l’état du projet](PROJECT_STATUS.md).
- Sauvegardes ZIP contenant la base SQLite et tous les fichiers, avec manifeste SHA-256; restauration contrôlée et copie de sécurité.

## Technologies et données

- Node.js 22, Express 5, SQL.js/SQLite.
- Accès général et accès administrateur distincts. Sessions persistées dans SQLite et mots de passe hachés avec bcryptjs.
- PDF stockés dans `storage/`, base dans `data/application.sqlite`.
- Frontend HTML/CSS/JavaScript sans framework.
- Docker Compose et image Linux `amd64`, compatible avec le QNAP TS-464.

## Lancement sous Windows 11

Prérequis : Node.js 22 LTS ou supérieur.

Depuis PowerShell, dans le dossier du projet :

```powershell
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Dans `.env`, définir un `ADMIN_PASSWORD` d’au moins 12 caractères, un `SITE_PASSWORD` distinct d’au moins 8 caractères et un `SESSION_SECRET` aléatoire d’au moins 48 caractères. Pour le lancement local en HTTP, régler `NODE_ENV=development`.

```powershell
npm start
```

Ouvrir `http://localhost:3000`. Au premier démarrage, `SITE_PASSWORD` et `ADMIN_PASSWORD` initialisent les deux accès. Après l’initialisation, les changements se font dans **Administration → Sécurité et sauvegardes**. Le serveur demande le mot de passe administrateur actuel. La rotation du mot de passe du site ferme l’accès aux deux niveaux. La rotation du mot de passe administrateur révoque les sessions administrateur.

Mode développement avec redémarrage automatique :

```powershell
npm run dev
```

## Tests

```powershell
npm test
```

La suite couvre les migrations, les règles, les deux niveaux d’accès et leur rotation, le remplacement des PDF, l’export, le compteur, la recherche de paroles et la sauvegarde. Les opérations d’import éventuellement exécutées par la suite utilisent exclusivement des données et des répertoires de test.

## Configuration

Le fichier [`.env.example`](.env.example) liste les variables de l’application. Sous Render, définissez-les sur le service. En local, renseignez-les dans `.env`.

| Variable | Usage |
| --- | --- |
| `NODE_ENV`, `PUBLIC_URL`, `TRUST_PROXY` | Mode de démarrage, adresse HTTPS publique et nombre de proxys de confiance. |
| `PORT`, `TIMEZONE` | Port d’écoute et fuseau horaire. Valeurs locales par défaut de `3000` et `Europe/Paris`. |
| `SESSION_SECRET`, `SITE_PASSWORD`, `ADMIN_PASSWORD` | Secret de session et mots de passe d’initialisation. |
| `DATA_DIR`, `STORAGE_DIR`, `BACKUP_DIR` | Dossiers de la base, des partitions et des sauvegardes. |
| `BACKUP_AT`, `BACKUP_RETENTION_DAYS` | Heure locale et durée de conservation des sauvegardes automatiques. Valeurs par défaut de `02:00` et `30` jours. |
| `AUTHORIZED_LYRICS_PROVIDERS` | Laisser vide jusqu’à confirmation des droits de reproduction. Indiquer les sources autorisées, séparées par une virgule. Valeurs prises en charge&nbsp;: `chantons-en-eglise`, `chants-de-messe`, `scrolleur-chanteur`. |
| `YOUTUBE_API_KEY` | Clé serveur ayant accès à YouTube Data API v3. Le formulaire propose le premier résultat vidéo de la recherche sur le titre et l’auteur, lorsqu’il est connu. En l’absence de clé ou si YouTube ne répond pas, le formulaire propose un lien vidéo déjà référencé pour le chant lorsqu’il en existe un, ainsi qu’un lien de recherche YouTube. |

La recherche d’un chant combine les crédits de Chantons en Église et les données de la bibliothèque. Les paroles proviennent des fiches de la bibliothèque ou des sources externes activées. Le bouton **Ajouter ces informations** renseigne l’auteur, la vidéo et les paroles en une action, dans les formulaires d’ajout et d’édition. Les paroles déjà présentes restent en place. Vérifiez la proposition avant d’enregistrer le chant.

## Outils de contrôle des anciennes sources

L’import définitif de la source fournie a déjà été effectué. Ne relancez pas `--execute --allow-production` : l’importateur refuse volontairement toute base qui contient déjà des chants.

Pour réexaminer les sources sans les modifier ni toucher aux données :

```powershell
node scripts\import-excel.js --workbook "import\Index chants de messe (1).xlsx" --pdf-zip "import\Chants-20261126T164817Z-1-001.zip" --report IMPORT_REPORT.json --markdown IMPORT_REPORT.md
```

Les commandes `npm run verify-pdf-links` et `npm run repair-pdf-links` servent au contrôle de provenance. Elles produisent des rapports locaux ignorés par Git. La réparation simule les changements par défaut.

Les fiches historiques restent gérables même sans PDF local. Pour les compléter, ajouter le fichier de l’édition autorisée via le formulaire de modification.

## Sauvegarde et restauration sous Windows

Avec l’application arrêtée :

```powershell
npm run backup
```

La sauvegarde complète est créée dans `backups/` (base, partitions, manifeste et empreintes). Copiez régulièrement cette archive sur un autre disque ou un stockage séparé.

Pour restaurer, arrêter d’abord le serveur :

```powershell
npm run restore -- "C:\chemin\vers\chants-messe-backup-AAAAMMJJTHHMMSSZ.zip"
npm start
```

La restauration vérifie les empreintes, les PDF et l’intégrité SQLite, crée une sauvegarde de sécurité des données courantes, puis remplace ensemble la base et le dossier de partitions. Pour restaurer sur une installation sans base existante, la sauvegarde doit provenir de cette application.

## Docker

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Renseigner les deux mots de passe, SESSION_SECRET, PUBLIC_URL et NODE_ENV=production.
docker compose up --build -d
docker compose logs -f chants-messe
```

Docker Compose démarre le site en Linux amd64. Il initialise la bibliothèque dans le dossier persistant `.nas-runtime/` ou dans le chemin défini par `NAS_RUNTIME_DIR`. Les fichiers d’exploitation restent disponibles après un remplacement du conteneur.

Pour Render, conserver le service existant et fournir `NODE_ENV=production`, `PUBLIC_URL` (l’origine HTTPS réelle), `SESSION_SECRET`, ainsi que les mots de passe d’initialisation si nécessaire. Render fournit `PORT`. Pour le mode Node, la commande de build est `npm ci` et la commande de démarrage `npm start`. En mode Docker, conserver le `Dockerfile` et la cible `/api/health`. Le serveur crée une sauvegarde avant d’appliquer des migrations sur une base existante. Pour préparer une mise à jour, réaliser aussi une sauvegarde externe cohérente depuis l’instance active ou avec le serveur arrêté.

Les procédures Docker, HTTPS et de mise à jour du QNAP sont dans le [guide de déploiement QNAP](DEPLOYMENT_QNAP.md).
- Le catalogue SOS Messe référence les psaumes et cantiques des dimanches et fêtes par cycle A, B ou C. La préparation place les références du jour en tête des psaumes. Les fiches donnent accès aux partitions et au texte sur le site d’origine. Un export contenant un psaume lié inclut un raccourci vers sa fiche et l’adresse dans le document de paroles. [Index de SOS Messe](https://www.sos-messe.fr/index-des-antiennes/) · [Conditions d’utilisation](https://www.sos-messe.fr/mentions-legales-et-cookies/)
- L’onglet **Églises de Noisy et Gournay** présente les horaires habituels du dimanche. Connectez-vous comme administrateur puis ouvrez cet onglet pour saisir les notes de sonorisation. [Horaires de la paroisse](https://eglisenoisylegrandetgournay.catho93.fr/horaires/)
