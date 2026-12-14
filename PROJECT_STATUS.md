# État du projet

Date : 13 décembre 2026 — correction du système de récupération des paroles

- Corrige le rapprochement des titres (accents, ponctuation, variantes), le score auteur/SECLI et la gestion des erreurs fournisseurs; les correspondances insuffisamment fiables sont soumises à validation.
- Ajoute une file d’approbation, les actions admin de validation/refus, le suivi des fournisseurs et la relance explicite des erreurs et anciens résultats; les paroles déjà enregistrées ne sont jamais remplacées.
- Migration 11 ajoute la référence SECLI; migration 12 reclasse les anciens résultats « introuvable »/« ambigu » en « à retester », sans démarrer de recherche.
- Aucune récupération massive n’a été lancée et aucune base ou parole de production n’a été modifiée. Le worker est désormais désactivé par défaut; son démarrage exige `LYRICS_AUTOMATION=1` et trois fournisseurs configurés.
- Scrolleur Chanteur et Chants de Messe ont des connecteurs existants. BibleSlide reste non configuré : le catalogue/API exact n’a pas été identifié, donc l’intégration réelle du troisième fournisseur et toute collecte associée restent incomplètes.
- Tests ciblés puis suite complète : 34/34 réussis. `node --check`, `docker compose config --quiet` et `docker compose build` réussis. Aucune récupération en ligne ni test de déploiement QNAP effectué.

Date : 13 décembre 2026 — téléchargement des partitions autorisées

- 251 chants actifs et 19 catégories; intégrité SQLite vérifiée (`PRAGMA integrity_check = ok`).
- Raffinement final de l’interface : mise en page sans étirement vertical, connexion admin compacte, préparations en lignes avec date et dernière modification distinctes, et identité visuelle harmonisée sur les pages publiques et d’administration. Aucune base, partition ou association n’a été modifiée.
- L’export des paroles en DOCX conserve les sauts de ligne, sépare les couplets/refrains et ajoute 12 points d’espace après chaque paragraphe.
- Vérification visuelle sur une instance isolée et une copie de la base : préparation, bibliothèque, préparations enregistrées, guide, page pédagogique et administration; aucune barre de défilement horizontale aux largeurs testées de 320, 375, 768, 1024 et 1366 px.
- L’administration présente toujours ses quatre sections restantes; les onglets Célébrations et Contenus éditoriaux restent absents.
- Tests de cette intervention : `npm test` (26/26), `node --check public/app.js`, `node --check server.js`, `docker compose config --quiet`, `docker compose build` et `git diff --check` réussis. L’instance de vérification a tourné sur le port 3001 avec une copie temporaire de la base. L’image a été construite, mais le conteneur de production n’a pas été redémarré et le déploiement sur QNAP n’a pas été testé.
- Les 189 lignes Excel avec lien (187 URL distinctes) sont associées aux 251 fiches par identité de source exacte, sans ambiguïté.
- Après confirmation explicite des droits, 86 PDF externes vérifiés ont été téléchargés (18 801 074 octets) et associés à 109 fiches. Le stockage contient maintenant 226 PDF valides au total; les 141 fichiers antérieurs sont inchangés par SHA-256.
- Contrôle exact par empreinte : 180 contenus distincts parmi les 226 PDF, avec 38 groupes byte-identiques. 37 groupes étaient entièrement préexistants; un des nouveaux téléchargements correspond exactement à un fichier déjà présent. Aucun ancien fichier n’a été supprimé ou remplacé.
- 249 chants sur 251 disposent d’une association locale dont le PDF complet a été vérifié en passant par l’application. Les 2 autres restent liés à leur URL Excel, mais ces sources ne fournissent pas de PDF valide.
- 185/187 URL distinctes renvoient une signature PDF; « Comme lui » renvoie un contenu non-PDF et « Recevez le Christ » une image JPEG.
- Les 251 routes de partitions ont été testées en direct : 249 réponses PDF complètes et 2 redirections exactes vers les sources non conformes.
- « Chant de la promesse » (ligne Excel 39), trouvé absent lors du contrôle final antérieur, ainsi que ses deux enregistrements de recherche de paroles ont été restaurés depuis la sauvegarde. La cause de cette disparition reste inconnue.
- Rapports : [contrôle ligne par ligne](./PDF_LINK_CONTROL_REPORT.md), [téléchargements effectués](./PDF_DOWNLOAD_REPORT.md), [doublons exacts](./PDF_DUPLICATES_REPORT.md), [données JSON](./PDF_LINK_CONTROL_REPORT.json) et [correspondances exactes](./IMPORT_PDF_REPAIR_REPORT.md).
- Sauvegardes vérifiées : pré-téléchargement (`backups/partitions-reconciliation-before-download-20261213T191816Z.zip`) et état final (`backups/partitions-reconciliation-final-after-download-20261213T192358Z.zip`).
- Vérifications : 26 tests réussis; configuration Compose, build Docker et vérification des 251 routes réussis.
- Interface ajoutée, sections d’administration supprimées et responsive déjà documentés ci-dessous.

Date : 9 décembre 2026 (historique)
Version corrective globale

## État au 9 décembre 2026 (historique)

- Sauvegarde vérifiée créée avant intervention.
- 251 fiches conservées; 140 PDF locaux conservés; aucun enregistrement réimporté.
- Les 189 liens PDF du classeur ont été rapprochés sans ambiguïté; `Au cœur de la planète` dispose des liens des deux fiches jumelles.
- Migration 10 appliquée: colonne `partition_url`, file persistante de paroles, cache et historique.
- Catégories omises rendues non déroulables.
- Contexte liturgique ordinaire simplifié.
- Débordement mobile 375 px corrigé.
- Suppression réelle des chants ajoutée avec préservation des préparations.
- Worker de paroles testé sur une copie temporaire; Scrolleur Chanteur et Chants de Messe sont intégrés, BibleSlide reconnu comme fournisseur non adapté.
- Suite finale: 26 tests réussis.

Date : 9 décembre 2026
Version : 1.0.0 — refonte liturgique centralisée

## État au 9 décembre 2026

- Sauvegarde vérifiable créée avant modification.
- Règles liturgiques centralisées dans `src/liturgy.js`, utilisées par le contexte, la préparation et les deux pages publiques.
- États de catégorie requis/facultatif/omis appliqués dans la préparation.
- Onglets Célébrations et Contenus éditoriaux retirés de l’administration.
- Recherche automatique de paroles non implémentée sur les fournisseurs tiers : aucune collecte stockée sans autorisation.
- Gestion des paroles disponible dans la fiche administration : saisie/collage manuel, URL de fiche consultée, origine et statut.
- Migration 9 ajoutée sans suppression ni écrasement des données existantes.
- Tests réussis : 26 tests; syntaxe Node, Compose et diff contrôlés.

Date : 27 novembre 2026
Version : 1.0.0 (spécification de refonte 1.1)

## Ajustements de lisibilité et documentation Docker

- Les incompatibilités sont regroupées par catégorie et formulées selon la portée réelle de la règle (saison, célébration ou contexte général), sans afficher les titres de chants.
- La note longue de Gloria et l’avertissement détaillé de partage ont été retirés de la page de préparation; l’évaluation liturgique et les fonctions de préparations communes restent inchangées.
- Aucun fichier utilisateur ou de données n’a été supprimé. L’inventaire n’a révélé aucun fichier temporaire de projet dont la suppression soit sûre et nécessaire.
- Documentation NAS exclusivement Docker mise à jour et guide distinct de structure du code ajouté.
- La suite complète passe avec 25 tests; syntaxe JavaScript, configuration Compose et `git diff --check` vérifiés.
- La recette navigateur confirme le message « Pas de Gloria pendant l’Avent » puis « Pas de Gloria pendant le Carême », sans liste de titres ni avertissement supprimé.
- Le build, health check, sauvegarde et restauration Compose passent sur des volumes nommés isolés. Le test a révélé puis corrigé une erreur `EXDEV` lors du renommage de sauvegarde entre volumes; vérification de santé réussie après restauration.
- L’empreinte de la base de production est inchangée (`2CBD40D70758BD8227B705C166BFF807FD93E3B4B5B1E3A47C4EF489D67BCEFF`); le stockage contient toujours 141 fichiers (53 998 132 octets). Aucun fichier de projet devenu inutile n’a été établi; seul le fichier Compose temporaire de recette a été retiré.
- Le QNAP physique et Container Station ne sont pas disponibles ici et restent à valider sur l’équipement.

## Refonte graphique 1.1

- Refonte appliquée aux parcours publics, aux fiches chant, aux préparations, aux pages de guide et à l’administration.
- Navigation rétractable sur ordinateur/tablette et panneau latéral sur téléphone; palette marine/crème et accents colorés harmonisés.
- Préparation : catégories repliées, sélection/modification/retrait, ressources directes, contexte incertain signalé sans l’ancien paragraphe sur les calendriers diocésains/locaux, et lien AELF à la date exacte.
- Bibliothèque en lignes avec recherche, filtre, compteur et accès aux fiches/ressources; associations liturgiques non renseignées restent explicitement absentes.
- Administration organisée en six sections et recherche des chants administrables.
- Sur une copie isolée de la bibliothèque, vérification des actions d’ajout/renommage/désactivation de catégorie, création/publication de célébration et règle, sauvegarde des contenus, changement de mot de passe puis reconnexion.
- Aucun import ni changement de données de production pendant la refonte. Empreinte de `data/application.sqlite` inchangée pendant cette tâche : `B31EBBE4DD1E363C0BE32C3477EF01F7C4E48F1FC6047AD7D5DFFB91E0F5EF79`; stockage inchangé (141 fichiers, 53 998 132 octets).

## Compléments de règles, ressources et administration

- Préparation et bibliothèque regroupent les catégories en « Requis » puis « Facultatif »; les catégories facultatives sont triées alphabétiquement.
- Les chants sans PDF restent visibles dans la bibliothèque et dans la sélection; le bouton PDF est explicitement indisponible et l’export reste bloqué si une partition sélectionnée manque.
- Audio, PDF et paroles s’ouvrent dans une modale intégrée, avec liens externes de repli seulement si nécessaire.
- Le calendrier distingue dans les règles structurées Gloria, Alléluia et les célébrations du Triduum; les tests couvrent les rangs de célébrations et la Veillée pascale.
- La catégorie « Chants scouts » remplace les anciennes catégories « Prière scoute » et « Promesse scoute » via la migration 8, sans fusionner les fiches.
- La migration normalise les associations liturgiques reconnues depuis les marqueurs source et conserve la couleur brute dans les métadonnées.
- L’ajout d’un chant exige son titre, sa catégorie et un PDF valide. L’édition d’une fiche existante permet de corriger les champs et les associations sans accès direct à SQLite.
- La publication d’une règle locale ou d’une recommandation exige une validation pastorale explicite.
- L’importateur reste en mode import initial : il refuse une base contenant déjà des chants plutôt que d’écraser des corrections manuelles.
- La migration a été vérifiée sur une copie de la base réelle. Elle n’a pas été appliquée aux données de production pendant cette tâche; faire une sauvegarde complète hors du conteneur avant le prochain démarrage applicatif qui l’appliquera.
- Le build, le démarrage, le contrôle de santé, la création d’un chant, la lecture PDF et la persistance base/fichier après redémarrage ont été vérifiés avec Docker Compose sur des volumes temporaires isolés.
- Après rechargement complet, le lecteur audio externe apparaît dans sa modale sans erreur CSP; la lecture effective reste dépendante du flux tiers et du navigateur.

## Livré

- Application Express/SQLite avec bibliothèque, recherche/filtres, fiches, lectures de partitions PDF et liens audio.
- Préparations partagées : enregistrement, réouverture, édition, suppression, révisions et export ZIP.
- Calendrier liturgique général, saisons, cycles, fêtes/solennités encodées, contexte explicitement incertain hors données connues, règles administrables et exceptions datées.
- Interface d’administration avec sécurité côté serveur, création initiale contrôlée et gestion des chants, catégories, contenus, règles, célébrations et mot de passe.
- Import initial exécuté sans modification du classeur ni de l’archive source : 189 lignes Excel, 251 fiches enregistrées et vérifiées, 140 fichiers PDF certains associés.
- Les chants sans ressource PDF locale ou externe valide restent signalés comme indisponibles; deux sources Excel ne fournissent pas de PDF exploitable.
- Une migration de correction garantit 189 identités sources, tout en reliant les fiches jumelles d’entrée/envoi issues de la même ligne.
- Sauvegardes complètes base + stockage, manifestes SHA-256, restauration vérifiée et copie de sécurité avant remplacement.
- Une sauvegarde de livraison complète est disponible sous `backups/chants-messe-backup-20261126T172819Z.zip`; elle a été restaurée et contrôlée en destination temporaire.
- Configuration Docker Compose pour `linux/amd64`, avec volumes hôtes persistants `data/`, `storage/` et `backups/`.
- Documentation de lancement, architecture, validation finale et déploiement pas-à-pas QNAP.

## Import initial réel (état historique du 26 novembre)

- 251 fiches réparties dans 16 catégories; les lignes de la catégorie entrée/sortie peuvent produire deux fiches. La réconciliation actuelle est décrite en tête de ce document.
- 140 partitions liées à partir de correspondances exactes valides; 111 fiches restent sans partition plutôt que recevoir une correspondance incertaine.
- Les deux fichiers `.pdf` invalides sont exclus; 87 lignes n’avaient pas de correspondance exacte; les suggestions ne sont pas appliquées.
- Les 4 liens audio externes à YouTube sont conservés; 7 liens audio sont absents.
- Le classeur ne fournit ni paroles, ni auteurs, ni compositeurs; ces informations restent vides.
- Les doublons Excel et les doublons de contenu PDF ne sont pas fusionnés.
- Les anomalies complètes et les correspondances sont dans [IMPORT_REPORT.md](./IMPORT_REPORT.md) et [IMPORT_REPORT.json](./IMPORT_REPORT.json).

## Vérifications exécutées

- `npm test` : 26 tests réussis, 0 échec à la dernière exécution.
- `git diff --check` : aucune erreur.
- Syntaxe Node contrôlée pour les modules serveur, import, sauvegarde/restauration et tests.
- Démarrage HTTP, connexion admin, protection des routes, origine étrangère rejetée, recherche, fiche et PDF.
- Préparation créée, relue, modifiée, partageable, révision obsolète refusée, export ZIP créé, puis suppression vérifiée.
- Session admin et préparation retrouvées après redémarrage réel du processus Node sur une base temporaire.
- Sauvegarde base + PDF et restauration contrôlées dans un test temporaire; restauration également vérifiée dans des répertoires neufs.
- Tests production refusant le démarrage sans secret fort et avec une URL HTTP/de démonstration.
- Import réel d’abord en destination temporaire, puis en production; nombres importés et empreintes des fichiers source vérifiés.
- Recette navigateur de refonte : sélections et retraits, rechargement d’une préparation, partage par presse-papiers, recherche publique et admin sur une copie de la bibliothèque, fiche avec PDF réel, paroles absentes, liens YouTube et HTTP externe, connexion/déconnexion admin et six sections vérifiées.
- Export et sauvegarde HTTP testés en `application/zip`; l’export a été téléchargé dans un dossier temporaire puis extrait, avec PDF, DOCX et TXT des paroles vérifiés.
- Responsive sans débordement horizontal constaté aux largeurs 277, 320, 375, 768 et 1280 px.
- Réconciliation finale : base mise à jour intentionnellement avec 251 URL source et `integrity_check=ok`; les 141 fichiers de stockage sont identiques à la sauvegarde vérifiée.
- `docker compose config` et `docker build` exécutés avec succès. Le QNAP physique et Container Station restent à valider.

## Limites et tâches d’exploitation

- Le déploiement sur un QNAP TS-464 n’a pas été testé. Le test Docker Compose effectué sur cette machine ne valide pas les permissions, le proxy TLS ou Container Station du NAS.
- La recette navigateur a été réalisée localement sur des copies temporaires; un test sur appareils physiques du groupe et sur le NAS reste à faire.
- Le calendrier couvre le général français calculable, pas l’ensemble des propres diocésains, mémoires et événements locaux. Les données inconnues ne sont pas inventées.
- Les règles initiales restent en brouillon jusqu’à validation par l’administrateur.
- Deux partitions restent inaccessibles comme PDF depuis leurs sources Excel; les détails et les URL sont listés dans le rapport exhaustif. Les paroles manquantes doivent être complétées si elles sont disponibles.
- Première mise en service : renseigner `.env`, configurer HTTPS sur le proxy inverse, démarrer et changer le mot de passe administrateur après connexion.
- Pour la résilience, recopier régulièrement les sauvegardes hors du NAS.

Voir [FINAL_VALIDATION.md](./FINAL_VALIDATION.md) pour les résultats détaillés et [DEPLOYMENT_QNAP.md](./DEPLOYMENT_QNAP.md) pour la procédure de déploiement.
Voir aussi [FINAL_REDESIGN_REPORT.md](./FINAL_REDESIGN_REPORT.md) pour les tests spécifiques de la refonte et leurs limites.
