# Architecture de Chants de messe SGDF

## Architecture applicative

- Monolithe Node.js 22 / Express 5 : API JSON et fichiers frontend servis par la même origine.
- Frontend responsive en HTML, CSS et JavaScript natifs.
- SQLite embarqué via SQL.js; les écritures produisent `data/application.sqlite`.
- Partitions PDF sous noms UUID contrôlés dans `storage/`.
- Image Docker sur `node:22-slim`, plateforme cible `linux/amd64`.

## Interface et navigation

- `public/index.html` fournit le shell commun, la navigation et la boîte de dialogue accessible.
- `public/styles.css` définit les variables de couleur, les composants partagés et les adaptations responsive.
- `public/app.js` gère les routes par fragment (`#prepare`, `#library`, `#saved`, `#guide`, `#pedagogy`, `#admin` et fiches chant), les interactions et les appels API.
- La grille de `main` est alignée au début du contenu afin que les pages, les alertes et les formulaires ne s’étirent pas artificiellement sur la hauteur disponible. Les changements de route ramènent la fenêtre en haut de page.
- La navigation conserve sa préférence; sans préférence enregistrée, elle démarre repliée sous 1100 px pour préserver l’espace de travail.
- Les préparations enregistrées sont affichées en lignes avec titre, date de messe, dernière modification et actions alignées; les onglets gardent leurs états accessibles au clavier et aux lecteurs d’écran.
- Les styles partagés donnent une identité chaude et cohérente aux formulaires, ressources, catégories liturgiques, listes, guides et écrans d’administration, avec des adaptations spécifiques aux petits écrans.
- `public/liturgical-notices.js` prépare les messages courts d’incompatibilité à partir des catégories et portées de règles fournies par le moteur, sans modifier ses décisions.
- La navigation est rétractable sur ordinateur/tablette et devient un panneau latéral sur téléphone. L’administration conserve quatre sections : bibliothèque, catégories, règles liturgiques, sécurité et sauvegardes.
- `public/aelf.js` ne construit l’URL AELF qu’à partir d’une date complète valide; le format utilisé est `/YYYY-MM-DD/france/messe`.
- La bibliothèque, la sélection et le récapitulatif partagent le rendu des accès directs Audio/PDF/Paroles. Les ressources absentes ne sont pas des liens actifs; la fiche chant présente également leur état.

## Données principales

- `categories` : catégories requises (principales) et facultatives, ordre et activation.
- `songs` : titre, catégorie, liens audio, paroles éventuelles, provenance, statut, nom de PDF local et URL de partition de secours (`partition_url`).
- `liturgical_rules` : portée saison/célébration, cible chant/catégorie, statut et publication.
- `celebrations` : événements datés soumis à validation.
- `preparations` : date, célébration, sélection ordonnée et numéro de révision.
- `admins` : hash bcrypt du seul compte administrateur.
- `admin_sessions` : sessions Express persistées et expirables.

Les migrations versionnées créent et mettent à niveau le schéma. La migration 8 réunit les catégories scoutes, met à jour les références de chants, règles et préparations, puis normalise les marqueurs de temps liturgique tout en gardant leur valeur source. Elle ne fusionne aucune fiche et ne supprime aucune partition. Les noms de chemins de partitions fournis par un client ne sont jamais utilisés : le serveur sert un PDF associé à un identifiant de chant.
Les temps liturgiques affichés sont dérivés uniquement des métadonnées explicites enregistrées; aucun marqueur inconnu n'est transformé en association.

## Sécurité

- L’administrateur est créé au premier démarrage uniquement si `ADMIN_PASSWORD` est configuré; aucun mot de passe de secours n’existe. Le mot de passe n’est pas réinitialisé par une modification de variable après création.
- bcryptjs avec facteur de coût 12 stocke le hash, jamais le mot de passe.
- En production, `SESSION_SECRET` doit être long et non prévisible, `PUBLIC_URL` doit être HTTPS et un premier mot de passe administrateur non faible est nécessaire. Le serveur refuse le démarrage si les paramètres requis sont absents ou de démonstration.
- Cookie de session `HttpOnly`, `SameSite=Lax`, `Secure` en production, durée de huit heures, renouvellement et rotation de l’identifiant au login.
- Les sessions sont enregistrées dans SQLite et supprimées à expiration.
- Routes d’administration contrôlées côté serveur; origines étrangères rejetées sur les méthodes modificatrices; limitation des tentatives de login; limite de taille pour JSON et fichiers.
- En-têtes de sécurité CSP, `X-Frame-Options`, `nosniff` et politique de référent. HTTPS de production à terminer sur un proxy inverse de confiance; `TRUST_PROXY=1` correspond à un proxy immédiatement en amont.
- Les PDF et lecteurs intégrés sont limités à la même origine (`frame-ancestors 'self'`, `SAMEORIGIN`) afin de permettre l’aperçu sans ouvrir l’application à l’inclusion sur d’autres sites.
- La CSP autorise explicitement les médias HTTP(S) externes pour les liens audio enregistrés; le navigateur peut toujours bloquer une source HTTP lorsqu’elle est intégrée à une page HTTPS.
- La limitation de login est en mémoire du processus : après redémarrage, son compteur est remis à zéro.

## Bibliothèque et import

Les liens de partitions issus du classeur sont conservés dans `songs.partition_url` tout en préservant les PDF locaux. `scripts/repair-pdf-links.js` n’associe une ligne que par l’identité source exacte (classeur, feuille, ligne et catégorie), les métadonnées source et le titre normalisé; il n’utilise aucun rapprochement flou. Il produit le détail de chaque ligne dans `IMPORT_PDF_REPAIR_REPORT.json` et `.md`.

`scripts/verify-pdf-links.js` vérifie les signatures des PDF locaux et distants, chaque URL unique et, si `APP_BASE_URL` est défini, chaque route `/api/songs/:id/pdf`. Les rapports `PDF_LINK_CONTROL_REPORT.json` et `.md` détaillent titre, auteur renseigné, URL d’origine, fichier local, état et contrôles. Les sources externes sont conservées sans copie locale lorsque les droits de redistribution ne sont pas établis; l’export ne récupère un PDF externe que si la réponse contient une signature PDF valide.

Après confirmation explicite des droits le 13 décembre 2026, 86 sources Excel vérifiées ont été copiées sous des noms dérivés de leur URL et associées à 109 fiches par leurs identifiants issus de la provenance Excel exacte. Le stockage contient 226 PDF valides; 249 chants ont une association locale vérifiée. Deux liens source ne renvoient pas un PDF et restent en secours externe, sans association locale inventée.

`PDF_DUPLICATES_REPORT.md` et `.json` regroupent les PDF par SHA-256. Les doublons préexistants sont conservés; un nouveau téléchargement identique à un PDF déjà présent est signalé sans écraser l’ancien fichier.

La recherche `GET /api/admin/song-reference-search` renvoie une proposition unique au formulaire de chant. Elle combine les crédits et les textes accessibles dans les catalogues configurés, ainsi que les données du répertoire local. Les crédits et les paroles sont rattachés par titre ou cote SECLI, avec contrôle de l’auteur quand il est connu. Les résultats de Chantons en Église sont réutilisés pendant une heure en mémoire, et ceux des autres catalogues pendant 24 heures dans `lyrics_lookup_cache`. Après avoir identifié l’auteur, le serveur interroge YouTube Data API avec le titre et l’auteur, puis retient le premier résultat vidéo. En cas d’indisponibilité ou d’absence de clé, il peut proposer une vidéo référencée pour le chant et fournit un lien de recherche YouTube.

Le serveur ne lance aucun traitement de récupération en arrière-plan. Les tables historiques `lyrics_lookup_tasks` et `lyrics_lookup_attempts` restent disponibles. La configuration `AUTHORIZED_LYRICS_PROVIDERS` détermine quelles sources peuvent fournir des paroles et quelles anciennes propositions peuvent être acceptées. Chantons en Église et Chants de Messe fournissent aussi les crédits publics du catalogue.

Les rapprochements normalisent les accents et la ponctuation, prennent en compte les variantes de titres, les auteurs et les références SECLI lorsqu’elles sont fournies par la fiche ou la source. Une panne fournisseur devient une erreur temporaire avec reprise exponentielle, jamais un résultat « introuvable ». Les résultats faibles ou ambigus restent en file de validation; l’acceptation admin n’écrit que si les paroles sont encore vides.

La migration 9 ajoute la provenance des paroles (`lyrics_origin`, `lyrics_source_url`, `lyrics_status`) et l’historique des recherches; la migration 11 ajoute la référence SECLI et la migration 12 rend les anciens résultats « introuvable »/« ambigu » relançables sans lancer le worker. Les paroles existantes ne sont pas modifiées par ces migrations.

`scripts/import-excel.js` lit le classeur fourni et l’archive ZIP sans modifier les originaux. Les catégories source sont traduites par une table explicite; les entrées/sorties peuvent produire deux fiches liées à la même identité source, sans fusionner des chants semblables. Les liens audio HTTP(S) et les métadonnées source sont conservés.

Une partition n’est liée qu’en cas de nom exact, d’association non ambiguë et de signature PDF valide. Les chants non associés et les liens audio absents restent importés; les anomalies et les suggestions jamais appliquées sont consignées dans [IMPORT_REPORT.md](./IMPORT_REPORT.md) et [IMPORT_REPORT.json](./IMPORT_REPORT.json). La migration 7 reconstruit l’identité source à partir du classeur, de la feuille, de la ligne et du bloc source : les deux catégories d’une même ligne entrée/sortie sont liées sans confondre d’autres blocs Excel occupant la même ligne.

## Calendrier et règles

- `src/liturgy.js` est la référence centralisée des temps liturgiques, célébrations particulières, textes descriptifs, orientations et catégories omises.
- Les deux pages publiques de guide sont rendues depuis cette structure versionnée dans le code; elles ne sont plus administrables comme contenus libres.
- La préparation applique l’état omis directement à la catégorie pour griser, rendre non sélectionnable et afficher « Omis pendant cette période ».
- Le calendrier général français calcule les saisons à partir de Pâques et du premier dimanche de l’Avent, les cycles A/B/C et les fêtes fixes/mobiles encodées.
- Le contexte ne déduit pas le propre diocésain ni les célébrations locales absentes; il les signale comme incertains jusqu’à ajout et validation administrative.
- L’interface montre un indicateur concis « Contexte liturgique à confirmer » sans le long paragraphe sur les calendriers diocésains/locaux; les raisons structurées et les calculs du moteur restent conservés.
- Le moteur ne tient compte que des règles publiées, distingue les trois statuts, et donne priorité à une incompatibilité lors de l’évaluation. L’interface résume les incompatibilités par catégorie et selon la portée effective de la règle (temps, célébration ou contexte général), sans exposer la liste des titres écartés.
- Le guide éditorial explique les règles mais n'est jamais interprété par le moteur. Seules les règles structurées publiées alimentent les avertissements et recommandations; les règles locales et recommandations requièrent une validation pastorale.
- Les règles initiales associées à l’IGMR sont des brouillons et doivent être validées avant publication.

Références : calendrier AELF France 2026 et Présentation générale du Missel romain (IGMR 53 et 62), détaillés dans le code des règles et les documents de calendrier.

## Préparations et export

Les préparations sont accessibles à tout utilisateur disposant du lien partagé; elles ne contiennent pas de comptes ou d’informations personnelles. Toute écriture vérifie la sélection liturgique et la révision. Une révision obsolète retourne HTTP 409 au lieu d’écraser silencieusement les modifications.

L’export produit un ZIP en mémoire avec les partitions présentes, un DOCX et un TXT des paroles. Dans le DOCX, les lignes vides séparent les paragraphes (refrains/couplets), les sauts de ligne simples sont préservés à l’intérieur de chaque paragraphe et 12 points d’espace sont ajoutés après chaque bloc. Une catégorie requise sans chant déclenche une confirmation dans l'interface; aucun fichier texte d'avertissement n'est ajouté. Une partition manquante ou illisible bloque l'export avec une erreur explicite.

## Persistance Docker

`compose.yaml` monte des dossiers hôtes relatifs au dossier du projet :

- `./data:/app/data`
- `./storage:/app/storage`
- `./backups:/app/backups`

Le remplacement du conteneur conserve la base et les partitions. Les archives sous `backups/` sont elles aussi hors du système de fichiers du conteneur; elles doivent être recopiées hors NAS pour protéger contre la panne du NAS.

## Sauvegarde et restauration

`scripts/backup.js` prend une photographie cohérente de la base et des fichiers, puis crée un ZIP avec tailles et empreintes SHA-256. L’administration peut télécharger ce ZIP; la commande de sauvegarde crée une archive dans `BACKUP_DIR`.

`scripts/restore.js` valide les chemins ZIP, tailles, manifestes, empreintes, signatures PDF et intégrité SQLite avant restauration. Il prépare la base dans `data/` et les partitions dans `storage/`, c’est-à-dire sur les mêmes volumes que leurs destinations, puis remplace leurs contenus avec une sauvegarde de sécurité préalable. Cette organisation évite un renommage entre volumes Docker distincts. La restauration fonctionne également dans des répertoires neufs.

Le serveur sauvegarde la base et les partitions avant toute migration en attente sur une installation existante. La migration 13 réunit les références sous `kyrie` et ajoute `usage_count`. Une préparation antérieure qui contenait un chant de chaque ancienne catégorie conserve ses choix. La migration 14 garantit la présence de `liturgical_rules.celebration_id` pour les bases plus anciennes.

L’export assemble le ZIP dans un fichier temporaire avant d’envoyer les en-têtes HTTP. Les partitions distantes sont téléchargées et validées une fois par entrée. Le serveur incrémente les compteurs dans une seule écriture après l’envoi complet et ferme la réponse en cas de rupture de flux. Un téléchargement complet désigne la fin du transfert observée par le serveur.

Les sessions générales et administrateur sont validées séparément. Chaque session a une durée fixe de huit heures, et les lectures seules ne réécrivent pas SQLite. Les sessions sont liées à la version des identifiants, ce qui permet d’invalider les accès concernés lors des rotations. En production, utiliser un proxy HTTPS de confiance et renseigner l’origine exacte dans `PUBLIC_URL`. Le contrôle d’état Docker interroge le port de `PORT` et conserve 3000 comme valeur par défaut.

Les résultats de la recette locale sont consignés dans [le rapport de validation](./FINAL_VALIDATION.md).

## Déploiement

Les secrets ne sont pas inclus dans l’image ni dans le dépôt. Le déploiement QNAP, HTTPS, création initiale de l’administrateur, mises à jour et sauvegarde/restauration est documenté dans [DEPLOYMENT_QNAP.md](./DEPLOYMENT_QNAP.md). Une présentation synthétique des composants est disponible dans [CODE_STRUCTURE.md](./CODE_STRUCTURE.md).
