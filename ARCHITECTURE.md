# Architecture de Chants de messe SGDF

## Architecture applicative

- Monolithe Node.js 22 / Express 5 : API JSON et fichiers frontend servis par la même origine.
- Frontend responsive en HTML, CSS et JavaScript natifs.
- SQLite embarqué via SQL.js; les écritures produisent `data/application.sqlite`.
- Partitions PDF sous noms UUID contrôlés dans `storage/`.
- Image Docker sur `node:22-slim`, plateforme cible `linux/amd64`.

## Données principales

- `categories` : catégories principales et bonus, ordre et activation.
- `songs` : titre, catégorie, liens audio, paroles éventuelles, provenance, statut et nom de PDF (vide si partition absente).
- `liturgical_rules` : portée saison/célébration, cible chant/catégorie, statut et publication.
- `celebrations` : événements datés soumis à validation.
- `preparations` : date, célébration, sélection ordonnée et numéro de révision.
- `admins` : hash bcrypt du seul compte administrateur.
- `admin_sessions` : sessions Express persistées et expirables.

Les migrations versionnées créent et mettent à niveau le schéma. Les noms de chemins de partitions fournis par un client ne sont jamais utilisés : le serveur sert un PDF associé à un identifiant de chant.

## Sécurité

- L’administrateur est créé au premier démarrage uniquement si `ADMIN_PASSWORD` est configuré; aucun mot de passe de secours n’existe. Le mot de passe n’est pas réinitialisé par une modification de variable après création.
- bcryptjs avec facteur de coût 12 stocke le hash, jamais le mot de passe.
- En production, `SESSION_SECRET` doit être long et non prévisible, `PUBLIC_URL` doit être HTTPS et un premier mot de passe administrateur non faible est nécessaire. Le serveur refuse le démarrage si les paramètres requis sont absents ou de démonstration.
- Cookie de session `HttpOnly`, `SameSite=Lax`, `Secure` en production, durée de huit heures, renouvellement et rotation de l’identifiant au login.
- Les sessions sont enregistrées dans SQLite et supprimées à expiration.
- Routes d’administration contrôlées côté serveur; origines étrangères rejetées sur les méthodes modificatrices; limitation des tentatives de login; limite de taille pour JSON et fichiers.
- En-têtes de sécurité CSP, `X-Frame-Options`, `nosniff` et politique de référent. HTTPS de production à terminer sur un proxy inverse de confiance; `TRUST_PROXY=1` correspond à un proxy immédiatement en amont.
- Les PDF et lecteurs intégrés sont limités à la même origine (`frame-ancestors 'self'`, `SAMEORIGIN`) afin de permettre l’aperçu sans ouvrir l’application à l’inclusion sur d’autres sites.
- La limitation de login est en mémoire du processus : après redémarrage, son compteur est remis à zéro.

## Bibliothèque et import

`scripts/import-excel.js` lit le classeur fourni et l’archive ZIP sans modifier les originaux. Les catégories source sont traduites par une table explicite; les entrées/sorties peuvent produire deux fiches liées à la même identité source, sans fusionner des chants semblables. Les liens audio HTTP(S) et les métadonnées source sont conservés.

Une partition n’est liée qu’en cas de nom exact, d’association non ambiguë et de signature PDF valide. Les chants non associés et les liens audio absents restent importés; les anomalies et les suggestions jamais appliquées sont consignées dans [IMPORT_REPORT.md](./IMPORT_REPORT.md) et [IMPORT_REPORT.json](./IMPORT_REPORT.json). La migration 7 reconstruit l’identité source à partir du classeur, de la feuille, de la ligne et du bloc source : les deux catégories d’une même ligne entrée/sortie sont liées sans confondre d’autres blocs Excel occupant la même ligne.

## Calendrier et règles

- Le calendrier général français calcule les saisons à partir de Pâques et du premier dimanche de l’Avent, les cycles A/B/C et les fêtes fixes/mobiles encodées.
- Le contexte ne déduit pas le propre diocésain ni les célébrations locales absentes; il les signale comme incertains jusqu’à ajout et validation administrative.
- Le moteur ne tient compte que des règles publiées, distingue les trois statuts, et donne priorité à une incompatibilité lors de l’évaluation.
- Les règles initiales associées à l’IGMR sont des brouillons et doivent être validées avant publication.

Références : calendrier AELF France 2026 et Présentation générale du Missel romain (IGMR 53 et 62), détaillés dans le code des règles et les documents de calendrier.

## Préparations et export

Les préparations sont accessibles à tout utilisateur disposant du lien partagé; elles ne contiennent pas de comptes ou d’informations personnelles. Toute écriture vérifie la sélection liturgique et la révision. Une révision obsolète retourne HTTP 409 au lieu d’écraser silencieusement les modifications.

L’export produit un ZIP en mémoire avec les partitions présentes, un DOCX, un TXT et les alertes sur les catégories obligatoires absentes. Une partition manquante ou illisible bloque l’export avec une erreur explicite.

## Persistance Docker

`compose.yaml` monte des dossiers hôtes relatifs au dossier du projet :

- `./data:/app/data`
- `./storage:/app/storage`
- `./backups:/app/backups`

Le remplacement du conteneur conserve la base et les partitions. Les archives sous `backups/` sont elles aussi hors du système de fichiers du conteneur; elles doivent être recopiées hors NAS pour protéger contre la panne du NAS.

## Sauvegarde et restauration

`scripts/backup.js` prend une photographie cohérente de la base et des fichiers, puis crée un ZIP avec tailles et empreintes SHA-256. L’administration peut télécharger ce ZIP; la commande de sauvegarde crée une archive dans `BACKUP_DIR`.

`scripts/restore.js` valide les chemins ZIP, tailles, manifestes, empreintes, signatures PDF et intégrité SQLite avant restauration. Il prépare les nouveaux fichiers à côté des destinations, crée une sauvegarde de sécurité des données existantes lorsqu’une base est présente, puis remplace base et stockage; il peut également restaurer dans des répertoires neufs.

## Déploiement

Les secrets ne sont pas inclus dans l’image ni dans le dépôt. Le déploiement complet QNAP, HTTPS, création initiale de l’administrateur, mises à jour et sauvegarde/restauration est documenté dans [DEPLOYMENT_QNAP.md](./DEPLOYMENT_QNAP.md).
