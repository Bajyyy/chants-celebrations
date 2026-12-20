# Changelog

## Messe builder — Maquette de connexion

- Intègre le nouveau bandeau, les visuels de la maquette de connexion et le nom Messe builder.
- Affiche une croix scoute bleue dans l’onglet du navigateur.

## 20/12/2026 — Connexion, bandeaux et entretien du dépôt

- Affiche les caractères des Templiers sous le champ de mot de passe pendant la saisie. Le champ conserve son masque, son curseur et sa sélection natifs.
- Réserve une zone au tracé décoratif des bandeaux afin de garder les cartouches des icônes au-dessus, y compris pour les titres seuls.
- Retire les visuels et symboles inutilisés, rassemble les migrations d’enrichissement qui suivent la même logique et actualise la documentation.

## Décembre 2026 — Catalogue et préparation des messes

- Ajoute au catalogue les références SOS Messe et complète les paroles et crédits des chants historiques.
- Fait remonter le psaume du jour, affiche les chants déconseillés et facilite leur sélection et leur réorganisation.
- Ajoute les horaires des églises et le déroulé détaillé de la messe au guide de préparation.
- Affiche les utilisations après les exports réussis et adapte le nom du ZIP au titre de la préparation. Le document Word garde un lien de consultation si les paroles manquent.

## 15/12/2026 — Nettoyage et organisation du code

- Regroupe l’administration, les ressources des chants et les contrôles de préparation dans des fichiers dédiés.
- Évite les lectures de PDF pour le contexte liturgique et l’enregistrement d’une préparation. Vérifie chaque partition une seule fois par liste.
- Retire les maquettes, les rapports d’opérations terminées et les ressources visuelles inutilisées. L’historique Git conserve ces fichiers.
- Documente la configuration et ajoute une carte du projet pour les personnes qui découvrent le code.

## 13/12/2026 — Fiabilisation de la récupération des paroles

- Améliore le rapprochement avec accents, ponctuation, variantes de titres, auteurs et références SECLI, y compris les références extraites des fiches de source.
- Distingue les absences confirmées, erreurs temporaires, sources non configurées, propositions à valider et résultats retrouvés.
- Ajoute les actions d’administration de validation/refus, le suivi des fournisseurs et la relance confirmée des erreurs et anciens résultats; une parole existante ne peut pas être écrasée.
- La migration 11 ajoute le champ SECLI; la migration 12 rend les anciens résultats « introuvable »/« ambigu » relançables sans effectuer de recherches.
- Le worker est opt-in (`LYRICS_AUTOMATION=1`) et exige que chaque source soit configurée, évitant toute collecte massive implicite.
- BibleSlide reste une intégration incomplète faute d’URL/catalogue/API exact; aucun texte ni lot de recherche n’a été récupéré pendant cette intervention.
- Tests : `npm test` (34/34), contrôles de syntaxe, configuration Compose et build Docker réussis; aucune base de production ni volume Docker modifié.

## 13/12/2026 — Structure des paroles dans l’export DOCX

- Conserve les sauts de ligne à l’intérieur des couplets et crée des paragraphes Word distincts pour les blocs séparés sur le site.
- Ajoute 12 points d’espace après chaque paragraphe de paroles pour mieux distinguer refrain et couplets.
- Le test d’export extrait le DOCX du ZIP et vérifie les paragraphes du refrain, des couplets 1 et 2, les sauts de ligne et l’espacement.
- `npm test` (26/26) et la reconstruction Docker réussis; aucune donnée ni aucun volume de production modifié.

## 13/12/2026 — Raffinement final de l’interface

- Corrige la cause des grands espaces vides : la grille principale n’étire plus ses blocs jusqu’à la hauteur de l’écran; l’écran de connexion admin et son message d’accès sont désormais compacts.
- Harmonise couleurs, navigation, typographie, boutons, cartes, formulaires, listes, guide et administration avec une direction plus chaleureuse.
- Présente les préparations en lignes avec titre, date de messe et dernière modification distincts; améliore l’intégration des onglets et l’alignement des actions sur ordinateur et téléphone.
- Fait démarrer la navigation repliée par défaut sur les écrans de moins de 1100 px si aucune préférence n’est enregistrée; les préférences existantes restent respectées.
- Réinitialise la position de défilement lors d’un changement de page et améliore la structure des cartes du guide et de la page pédagogique sans modifier leur contenu métier.
- Validation sur une instance locale isolée et une copie de la base : parcours publics, administration, choix d’un chant, onglet précédent, état statique des catégories omises, affichage PDF et navigation mobile; aucune barre horizontale aux largeurs 320, 375, 768, 1024 et 1366 px.
- Vérifications automatisées : `npm test` (26/26), `node --check public/app.js`, `docker compose config --quiet`, `docker compose build` et `git diff --check` réussis.

## 13/12/2026 — Téléchargement local des partitions autorisées

- Après confirmation explicite des droits, télécharge 86 PDF Excel vérifiés, soit 18 801 074 octets, puis les associe à 109 fiches par provenance exacte.
- Le stockage compte 226 PDF valides (227 fichiers au total); les 141 fichiers préexistants sont tous inchangés par SHA-256.
- Le contrôle par empreinte constate 180 contenus distincts et 38 groupes de doublons exacts (37 groupes préexistants et un groupe comportant un nouveau téléchargement identique); aucun ancien fichier n’est supprimé.
- Vérifie les 249 PDF locaux en téléchargeant intégralement leurs réponses depuis l’application; les 2 sources restantes sont redirigées exactement mais ne fournissent pas de PDF valide.
- « Comme lui » reste non-PDF et « Recevez le Christ » reste une image JPEG; aucune association approximative n’est créée.
- Régénère les rapports d’import et de contrôle, et ajoute le détail des 86 fichiers téléchargés, des 109 associations et des doublons exacts.
- Sauvegarde pré-téléchargement et sauvegarde finale ZIP vérifiées; base intègre, 0 violation de clé étrangère.
- Validation après redémarrage du conteneur : `npm test` (26 réussis), `docker compose config`, build Docker et 251 routes vérifiées.

## 13/12/2026 — Réconciliation exhaustive des partitions Excel

État initial avant confirmation des droits et téléchargement local; l’état courant est décrit dans la section précédente.

- Relit le classeur complet : 189 lignes avec lien et 187 URL distinctes, associées aux 251 fiches par identité source Excel exacte, sans rapprochement approximatif.
- Persiste les URL source pour les 251 chants, sans réimporter les données ni toucher aux 140 fichiers PDF existants.
- Remplace les scripts de réparation et de vérification par des contrôles stricts et un rapport ligne par ligne comprenant titre, auteur renseigné, URL, fichier local et état.
- Vérifie les 187 sources externes et les 251 routes PDF de l’application; 185 sources renvoient un PDF, 249 fiches sur 251 et 187 lignes Excel sur 189 sont accessibles comme PDF.
- Signale les deux cas encore à corriger : « Comme lui » (réponse non-PDF) et « Recevez le Christ » (image JPEG).
- Aucune copie externe conservée, faute d’indication d’autorisation de redistribution; les URL d’origine restent accessibles comme solutions de secours.
- Sauvegarde base + stockage vérifiée avant modification; les 141 fichiers de stockage restent identiques par SHA-256.
- Lors du contrôle final, « Chant de la promesse » (ligne Excel 39) et ses deux entrées de recherche de paroles, absents de la base courante, ont été restaurés depuis la sauvegarde pré-intervention; la cause de leur disparition n’a pas été établie.
- Sauvegardes vérifiées avant récupération et après réparation : `backups/partitions-reconciliation-before-record-recovery-20261213T183336Z.zip` et `backups/partitions-reconciliation-final-20261213T1837Z.zip`.
- Validation finale : `npm test` (26 réussis), `docker compose config`, build Docker, 251 routes vérifiées sur une copie isolée; base intègre et 140 PDF locaux inchangés.

## 09/12/2026 — Corrections finales PDF, administration et interface

- Réapplique définitivement les 189 liens Excel dans `songs.partition_url` sans réimport ni écrasement des fiches.
- Vérifie « Au cœur de la planète » et produit les rapports PDF JSON/Markdown.
- Supprime le choix de catégorie présélectionné lors de l’ajout.
- Remplace Apple Music par un parcours de recherche intégré aux sources de paroles: titre, auteur, paroles et lien YouTube de secours.
- Supprime les anciens boutons « Relancer les paroles manquantes », « Reprendre les erreurs » et l’aide Apple Music.
- Ajoute les validations obligatoires titre/catégorie/PDF côté interface et serveur.
- Corrige le compteur: 26 fiches sur 251 contiennent actuellement un texte enregistré non vide.
- Corrige le nom ZIP au format « Messe JJ MM AAAA.zip » et conserve uniquement `Paroles.docx`.
- Revoit réellement la palette, les proportions, les cartes, les listes et les états de l’application.
- Compacte les préparations enregistrées et corrige le débordement mobile à 375 px.

## 09/12/2026 — Réparation PDF, ommissions liturgiques et automatisation des paroles

- Répare les liens de partitions issus du classeur Excel sans réimporter les 251 fiches.
- Ajoute la colonne persistante `partition_url`, conserve les PDF locaux et les liens externes.
- Transforme les catégories liturgiques omises en contrôles statiques non déroulables avec la mention exacte demandée.
- Retire la bulle de contexte liturgique pour les jours de semaine ordinaires.
- Corrige le débordement horizontal mobile à 375 px.
- Compacte les lignes de préparations enregistrées.
- Ajoute la suppression réelle des chants avec vérification des préparations et fichiers partagés.
- Ajoute une file persistante de récupération des paroles, un worker autonome, reprises exponentielles et statut administratif.
- Intègre Scrolleur Chanteur depuis son JSON public GitHub et Chants de Messe depuis son catalogue public; BibleSlide est identifié comme fournisseur biblique non adapté aux cantiques.
- Supprime les champs techniques des paroles de l’écran d’import et applique réellement les références Apple Music.
- Ajoute le script reproductible `npm run repair-pdf-links -- --workbook <xlsx>`.

## 09/12/2026 — Centralisation liturgique et gestion des paroles

- Centralise dans `src/liturgy.js` les temps liturgiques, fêtes particulières, catégories omises, descriptions et orientations.
- Affiche la catégorie omise dans la préparation avec le libellé exact « Omis pendant cette période » et son état grisé/non sélectionnable.
- Remplace les pages éditoriales administrables par des guides publics construits directement depuis le contenu liturgique versionné.
- Retire les onglets Célébrations et Contenus éditoriaux de l’administration et leurs API de création/modification éditoriale.
- Ajoute les séparateurs de catégories « Requis » et « Facultatif » dans le filtre bibliothèque.
- Prépare la gestion des paroles sans récupération automatique non autorisée : recherche externe par liens, saisie manuelle, provenance, source et actions de reprise sur tous les chants sans paroles.
- Ajoute la migration 9 pour conserver la provenance des paroles et l’historique des recherches manuelles.
- Sauvegarde vérifiable créée avant les modifications : archive ZIP avec 140 partitions.
- Vérifications réussies : `npm test` (26 tests), syntaxe JavaScript, `docker compose config --quiet` et `git diff --check`.

## 27/11/2026 — Messages liturgiques et documentation d’exploitation

- Regroupe les incompatibilités par catégorie, sans titres de chants, et indique le temps ou la célébration de la portée de la règle.
- Remplace les détails Gloria du menu par une note courte lorsque le choix est déconseillé; retire la phrase longue sur les célébrations ayant leurs propres rubriques.
- Retire de la page de préparation l’avertissement détaillé sur le partage, sans changer l’accès commun aux préparations.
- Met à jour le cahier fonctionnel et la spécification visuelle pour refléter ces décisions.
- Réorganise la documentation de déploiement pour le seul QNAP/Docker et ajoute un guide synthétique de la structure du code.
- Corrige la restauration Docker : les zones de préparation de la base et des partitions restent dans leurs volumes respectifs, évitant l’erreur système `EXDEV`.
- Vérifie `npm test` (25 réussis), les contrôles de syntaxe et de diff, ainsi que le build, le démarrage, l’health check et la sauvegarde/restauration Compose sur des volumes isolés; un PDF sauvegardé est restauré et le fichier ajouté après la sauvegarde est retiré.
- Aucun fichier de données utilisateur supprimé; le QNAP physique reste à valider.

## 27/11/2026 — Validation finale

- Validation finale de la suite : `npm test` passe avec 21 tests et aucun échec; `git diff --check` est également propre.
- Build et lancement Docker Compose exécutés sur des volumes isolés; health check, authentification, création de chant, PDF et persistance après redémarrage vérifiés.
- Revalidation navigateur du lecteur audio après correction de la CSP : lecteur intégré présent, sans erreur CSP; la lecture d’un flux tiers réel reste dépendante de sa disponibilité.
- Vérification de l’export avec catégorie requise manquante : confirmation affichée, ZIP généré après confirmation et aucun TXT d’avertissement ajouté.
- Empreinte de la base et contenu du stockage de production inchangés; les données/volumes temporaires de validation ont été nettoyés. Le QNAP n’a pas été testé.

## 26/11/2026 — Règles, catégorie scoute et ressources intégrées

- Distingue les règles structurées officielles de célébration des recommandations; une règle locale ou une recommandation doit être validée pastoralement avant publication.
- Renforce les tests du Gloria, de l’Alléluia, des solennités en Avent/Carême et du Vendredi saint, qui n’est pas une messe.
- Ajoute la migration 8 pour réunir « Prière scoute » et « Promesse scoute » dans « Chants scouts » sans fusionner les fiches, et pour convertir les marqueurs de saison reconnus en tags persistants avec provenance conservée.
- Affiche les chants sans partition dans la bibliothèque et la sélection, avec une ressource PDF explicitement indisponible; l’export reste bloqué si une partition sélectionnée manque.
- Ajoute les modales internes pour PDF, paroles et audio; les solutions de repli vers des sites externes restent explicites.
- Rend les catégories « Requis » et « Facultatif » et retire les libellés de bonus/obligation des groupes de préparation.
- L’ajout d’un chant exige un PDF valide; les fiches existantes peuvent être corrigées dans l’administration, y compris leurs tags et leurs partitions.
- Met à jour l’architecture, le cahier visuel, le README, l’état du projet et la procédure QNAP.
- Autorise explicitement les médias HTTP(S) dans la CSP afin que les liens audio externes pris en charge restent utilisables.
- `npm test` : 21 tests réussis, 0 échec. Le build Compose, l’authentification, les ressources, le redémarrage avec persistance et l’export sont vérifiés en local sur des copies/volumes isolés. La migration de la bibliothèque réelle est validée sur une copie; aucun import ni démarrage migratoire n’a modifié la base de production.

## 26/11/2026 — Refonte graphique et recette de l’interface

- Harmonisation de l’interface autour du bleu marine, du fond crème et des accents colorés; navigation rétractable et panneau latéral mobile.
- Refonte des parcours préparation, bibliothèque en lignes, fiches chant, récapitulatif, préparations sauvegardées, guide, pédagogie et administration.
- Ajout des accès directs Audio/PDF/Paroles aux emplacements concernés; les liens HTTP(S) externes restent pris en charge et les ressources absentes sont signalées.
- Suppression du texte long sur les calendriers diocésains/locaux dans la préparation, en conservant un état d’incertitude visible et le moteur liturgique.
- Ajout des tags vérifiés à la fiche chant API; les associations manquantes ne sont pas inventées.
- Correction d’un état de recherche non initialisé qui empêchait l’ouverture de la bibliothèque; suppression de la largeur minimale et du défilement global animé pour les petits écrans.
- Correction de la modification du mot de passe admin : conservation de la référence du formulaire avant l’appel asynchrone, puis test de déconnexion et de reconnexion.
- Recette navigateur sur copies temporaires : préparation sauvegardée/réouverte/modifiée/supprimée, sélection et retrait, partage, recherche, ressources réelles, connexion admin, six sections, opérations administratives et vues responsive.
- Export validé en HTTP 200; archive extraite avec un PDF, un DOCX, deux fichiers TXT et les alertes. Aucune donnée de production modifiée.
- `npm test` : 20 tests réussis. Docker n’était pas disponible; aucun build Compose/QNAP n’est revendiqué.

## 26/11/2026 — Livraison et validation de la bibliothèque réelle

- Import définitif après contrôle et copie de sauvegarde des dossiers persistants : 251 fiches créées et vérifiées, 140 partitions exactes conservées.
- Les 111 fiches sans correspondance PDF sûre restent importées sans partition; aucune suggestion n’est appliquée et aucun doublon de titre n’est fusionné.
- Rapports d’import révisés pour distinguer les anomalies recensées des données effectivement importées.
- Ajout de tests de démarrage, d’authentification, de contrôle d’origine, de recherche/fiche/PDF, de préparation partagée, de révision, d’export et de persistance de session après redémarrage.
- Configuration de production renforcée : HTTPS et hôte réel requis, secrets de production robustes requis, aucun mot de passe admin de secours.
- Correction du filtrage des fiches sans PDF dans les sélections publiques et de la politique anti-cadrage afin de permettre l’aperçu PDF même origine.
- Migration des identités source pour préserver le lien entrée/envoi de la même ligne Excel sans confondre des catégories situées sur une ligne commune.
- Ajout de sauvegardes ZIP cohérentes comprenant base, partitions et manifeste; validation accrue et restauration possible vers des dossiers neufs.
- Volumes Compose persistants ajoutés pour les sauvegardes; plateforme `linux/amd64`; fichier `.dockerignore` et exclusion des archives de sauvegarde du dépôt.
- Documentation mise à jour : README, architecture, état, validation finale et déploiement QNAP.

## 26/11/2026 — Import réel Excel/ZIP et liens audio

- Adaptation de l’importateur à la structure réelle du classeur, ses catégories fusionnées, marqueurs et liens hypertexte, et à l’archive ZIP des partitions.
- Ajout de l’extraction temporaire contrôlée, des rapports d’anomalies et de la vérification des associations dans une base de test isolée.
- Préservation des liens audio HTTP(S) externes à YouTube; conservation séparée des liens YouTube.
- Les doublons Excel restent distincts et les correspondances suggérées restent manuelles.

## 26/11/2026 — Lot 1 : calendrier liturgique et moteur de règles

- Calcul du calendrier général français à partir de Pâques, de l’Avent, des cycles dominicaux et des fêtes/solennités encodées.
- Ajout des célébrations locales datées avec brouillon, validation/publication administrative et association aux préparations.
- Application des règles publiées et des trois statuts; vérification côté serveur.
- Ajout de tests de calendrier, règles, migrations, import et routes HTTP.
- Les propres diocésains non renseignés restent explicitement incertains; les règles liturgiques initiales restent des brouillons.

## 26/11/2026 — Version 1.0.0

- Création de l’application web, de l’administration, de la bibliothèque, des préparations et de l’export.
- Ajout des migrations SQL.js/SQLite, de Docker Compose et de la documentation initiale.
