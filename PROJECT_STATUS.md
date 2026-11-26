# État du projet

Date : 26 novembre 2026  
Version : 1.0.0

## Livré

- Application Express/SQLite avec bibliothèque, recherche/filtres, fiches, lectures de partitions PDF et liens audio.
- Préparations partagées : enregistrement, réouverture, édition, suppression, révisions et export ZIP.
- Calendrier liturgique général, saisons, cycles, fêtes/solennités encodées, contexte explicitement incertain hors données connues, règles administrables et exceptions datées.
- Interface d’administration avec sécurité côté serveur, création initiale contrôlée et gestion des chants, catégories, contenus, règles, célébrations et mot de passe.
- Import définitif exécuté sans modification du classeur ni de l’archive source : 189 lignes Excel, 251 fiches enregistrées et vérifiées, 140 fichiers PDF certains associés.
- Les chants sans partition valide restent accessibles à l’administration mais sont masqués dans les sélections publiques.
- Une migration de correction garantit 189 identités sources, tout en reliant les fiches jumelles d’entrée/envoi issues de la même ligne.
- Sauvegardes complètes base + stockage, manifestes SHA-256, restauration vérifiée et copie de sécurité avant remplacement.
- Une sauvegarde de livraison complète est disponible sous `backups/chants-messe-backup-20261126T172819Z.zip`; elle a été restaurée et contrôlée en destination temporaire.
- Configuration Docker Compose pour `linux/amd64`, avec volumes hôtes persistants `data/`, `storage/` et `backups/`.
- Documentation de lancement, architecture, validation finale et déploiement pas-à-pas QNAP.

## Import réel

- 251 fiches réparties dans 16 catégories; les lignes de la catégorie entrée/sortie peuvent produire deux fiches.
- 140 partitions liées à partir de correspondances exactes valides; 111 fiches restent sans partition plutôt que recevoir une correspondance incertaine.
- Les deux fichiers `.pdf` invalides sont exclus; 87 lignes n’avaient pas de correspondance exacte; les suggestions ne sont pas appliquées.
- Les 4 liens audio externes à YouTube sont conservés; 7 liens audio sont absents.
- Le classeur ne fournit ni paroles, ni auteurs, ni compositeurs; ces informations restent vides.
- Les doublons Excel et les doublons de contenu PDF ne sont pas fusionnés.
- Les anomalies complètes et les correspondances sont dans [IMPORT_REPORT.md](./IMPORT_REPORT.md) et [IMPORT_REPORT.json](./IMPORT_REPORT.json).

## Vérifications exécutées

- `node --test` : 18 tests réussis, 0 échec lors du dernier lancement.
- Syntaxe Node contrôlée pour les modules serveur, import, sauvegarde/restauration et tests.
- Démarrage HTTP, connexion admin, protection des routes, origine étrangère rejetée, recherche, fiche et PDF.
- Préparation créée, relue, modifiée, partageable, révision obsolète refusée, export ZIP créé, puis suppression vérifiée.
- Session admin et préparation retrouvées après redémarrage réel du processus Node sur une base temporaire.
- Sauvegarde base + PDF et restauration contrôlées dans un test temporaire; restauration également vérifiée dans des répertoires neufs.
- Tests production refusant le démarrage sans secret fort et avec une URL HTTP/de démonstration.
- Import réel d’abord en destination temporaire, puis en production; nombres importés et empreintes des fichiers source vérifiés.

## Limites et tâches d’exploitation

- Le déploiement Docker et le fonctionnement sur un QNAP TS-464 n’ont pas été testés : Docker et le NAS ne sont pas accessibles dans cet environnement.
- Les pages et interactions web doivent être vérifiées sur le navigateur et les appareils du groupe lors de la recette NAS.
- Le calendrier couvre le général français calculable, pas l’ensemble des propres diocésains, mémoires et événements locaux. Les données inconnues ne sont pas inventées.
- Les règles initiales restent en brouillon jusqu’à validation par l’administrateur.
- 111 fiches restent sans partition; les paroles manquantes doivent être complétées si elles sont disponibles.
- Première mise en service : renseigner `.env`, configurer HTTPS sur le proxy inverse, démarrer et changer le mot de passe administrateur après connexion.
- Pour la résilience, recopier régulièrement les sauvegardes hors du NAS.

Voir [FINAL_VALIDATION.md](./FINAL_VALIDATION.md) pour les résultats détaillés et [DEPLOYMENT_QNAP.md](./DEPLOYMENT_QNAP.md) pour la procédure de déploiement.
