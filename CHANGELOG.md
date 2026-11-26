# Changelog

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
