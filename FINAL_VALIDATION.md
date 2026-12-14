# Validation finale

Date de validation : 27 novembre 2026. Les contrôles applicatifs et Docker Compose sont locaux; aucun QNAP n’était accessible.

## Addendum final — état réel de la bibliothèque (13 décembre 2026)

- Contrôle direct de la base réparée : 251 chants actifs, 19 catégories actives, aucune catégorie manquante, `PRAGMA integrity_check = ok` et aucune violation de clé étrangère.
- Les 189 lignes Excel avec lien ont été associées par identité de provenance exacte aux 251 fiches; 187 URL distinctes, aucune association ambiguë ou introuvable.
- Après confirmation explicite des droits, 86 PDF de sources Excel vérifiées ont été téléchargés (18 801 074 octets) et associés à 109 chants par provenance exacte. Le stockage contient 226 PDF valides et 227 fichiers au total.
- Les 141 fichiers antérieurs sont identiques par SHA-256 à la sauvegarde pré-téléchargement. Aucun fichier existant n’a été supprimé ou remplacé.
- Le contrôle SHA-256 trouve 180 contenus distincts, 38 groupes identiques (dont 37 groupes uniquement préexistants); un nouveau fichier du lot est identique à un ancien. Les détails figurent dans [PDF_DUPLICATES_REPORT.md](./PDF_DUPLICATES_REPORT.md).
- Vérification complète des réponses HTTP : les 249 routes avec association locale ont livré le PDF entier, avec signature et marqueur de fin valides; les 2 autres ont répondu par redirection vers leur URL Excel exacte.
- Vérification des sources : 185/187 URL distinctes renvoient un PDF; « Comme lui » renvoie un contenu non-PDF et « Recevez le Christ » renvoie `image/jpeg`. Ces deux chants restent sans partition exploitable et ne sont pas déclarés réparés.
- Pendant le contrôle final, « Chant de la promesse » (ligne 39 du classeur) et ses enregistrements de recherche de paroles étaient absents. Ils ont été restaurés depuis la sauvegarde vérifiée; la cause de l’absence n’a pas été déterminée. La base a ensuite été vérifiée à 251 chants.
- Sauvegarde pré-téléchargement vérifiée : `backups/partitions-reconciliation-before-download-20261213T191816Z.zip`. Sauvegarde finale vérifiée : `backups/partitions-reconciliation-final-after-download-20261213T192358Z.zip`.
- Rapports détaillés : [contrôle des liens](./PDF_LINK_CONTROL_REPORT.md), [téléchargements](./PDF_DOWNLOAD_REPORT.md) et [doublons exacts](./PDF_DUPLICATES_REPORT.md).
- Résultats finaux : `npm test` — 26 réussis, 0 échec; `docker compose config` — réussi; `docker build` — réussi; conteneur redémarré et vérifié sain. Aucun QNAP physique n’était disponible.

## État initial avant confirmation des droits — réconciliation des partitions (13 décembre 2026)

- Excel relu en entier : 189 lignes avec lien PDF, 187 URL distinctes; 189 lignes appariées sans ambiguïté aux 251 fiches par identité de source exacte.
- Base : 251/251 fiches ont maintenant une ressource locale ou une URL source persistée; `PRAGMA integrity_check` renvoie `ok`.
- Stockage : 140 PDF locaux valides; les 141 fichiers présents avant l’opération sont inchangés par SHA-256. Une sauvegarde complète a été créée et vérifiée avant l’écriture.
- Sources externes : 185/187 URL distinctes renvoient une signature PDF; « Comme lui » renvoie un contenu non-PDF et « Recevez le Christ » une image JPEG. Aucun remplacement n’a été inventé et les deux URL originales sont conservées.
- Application : 251/251 routes testées sur la base mise à jour; 249 fiches ont un PDF effectivement vérifié, 2 restent sans PDF exploitable. L’API catalogue retourne `has_partition` pour 251/251, ce qui ne remplace pas le contrôle effectif des deux sources signalées.
- Aucun PDF externe n’a été copié faute de preuve des droits de redistribution. Les rapports ligne par ligne sont dans [PDF_LINK_CONTROL_REPORT.md](./PDF_LINK_CONTROL_REPORT.md) et [PDF_LINK_CONTROL_REPORT.json](./PDF_LINK_CONTROL_REPORT.json).
- Vérifications : `npm test` (26 réussis), `docker compose config` et `docker build` réussis. Le QNAP physique n’a pas été testé.

## Addendum — lisibilité des incompatibilités et restauration Docker

- `npm test` : **25 tests réussis, 0 échec** après ajout de tests de messages regroupés et contextuels.
- En navigateur, le dimanche de l’Avent du 6 décembre 2026 affiche un seul message « Pas de Gloria pendant l’Avent »; la date du 8 mars 2026 affiche le message adapté au Carême. Les titres de chants ne figurent pas dans le résumé. La phrase longue du menu Gloria et l’avertissement détaillé des préparations communes sont absents.
- Le premier test de restauration Docker a fait apparaître une erreur `EXDEV`, due à un renommage traversant des volumes séparés. Le script a été corrigé pour préparer les fichiers dans les volumes de destination.
- Après correction, sauvegarde puis restauration ont été exécutées avec la configuration Compose du projet et des volumes nommés isolés. Un PDF a bien été restauré, un fichier ajouté après la sauvegarde a été retiré, le service est redevenu sain et `/api/health` a répondu `{"ok":true}`.
- Les données de production sont intactes : empreinte SQLite `2CBD40D70758BD8227B705C166BFF807FD93E3B4B5B1E3A47C4EF489D67BCEFF`, stockage de 141 fichiers (53 998 132 octets). Le QNAP/Container Station n’a pas été testé physiquement.

## Addendum — règles, ressources et migration 8

- Suite complète après les corrections : `npm test` — **21 tests réussis, 0 échec**.
- La migration 8 a été appliquée à une copie de la base réelle : 251 fiches et 140 références PDF avant/après, aucune catégorie scoute ancienne, toutes les sélections concernées réécrites, 251 tags JSON et marqueurs sources conservés. Le fichier de production n’a pas été migré pendant cette session.
- Les chants sans partition sont désormais accessibles dans la bibliothèque et la sélection, avec PDF explicitement indisponible; l’export reste refusé si une partition sélectionnée manque.
- La création de règle locale est testée avec rejet de publication sans validation pastorale, puis publication après validation.
- Les cas Gloria/Alléluia ont des tests dédiés pour l’Avent, Noël, une solennité du Carême, le temps pascal et le Vendredi saint.
- Les modales PDF, YouTube, audio externe et paroles ont été parcourues dans le navigateur. Les lecteurs PDF/YouTube s’ouvrent dans la page; YouTube a présenté son lien de repli. La source audio externe a révélé une restriction CSP, corrigée par une directive `media-src` limitée aux schémas HTTP(S), puis le test API correspondant a réussi.
- Après reconstruction Compose et rechargement complet de la page, le lecteur audio externe est présent dans la modale sans erreur CSP. Le lien de validation était une URL d’exemple et ne permet pas de revendiquer la lecture d’un vrai flux.
- L’export confirmé malgré une catégorie requise vide a été extrait sur les données de test; aucun TXT d’avertissement n’est ajouté au ZIP.
- Docker Compose a été construit et lancé sur des volumes de validation isolés; contrôle de santé, connexion admin, création de chant, PDF et persistance après redémarrage vérifiés. Les fichiers et conteneurs temporaires ont ensuite été supprimés.

## Addendum — refonte de l’interface

Après les dernières corrections, `npm test` a été exécuté : **21 tests réussis, 0 échec**. Une
recette navigateur complémentaire a testé les parcours de préparation, recherche,
ressources, administration et affichages responsive sur des copies temporaires. Le
détail et les limites sont consignés dans
[`FINAL_REDESIGN_REPORT.md`](./FINAL_REDESIGN_REPORT.md).

## Fonctions livrées et recette effectuée

- **Bibliothèque** : 251 fiches chargées dans la base; recherche accent-insensible, fiche détaillée, notice explicite « Paroles absentes », lien audio et partition testés. Les chants sans partition valide restent visibles dans les parcours publics avec accès PDF désactivé.
- **Préparations** : création, enregistrement, réouverture par URL partagée, modification, suppression et conflit de révision testés par tests HTTP et dans le navigateur.
- **Calendrier et sélection** : saisons, fêtes, solennités, changements de cycle et dates représentatives testés; contexte local inconnu signalé comme incertain. Les règles brouillon/publiées et les trois statuts sont vérifiés.
- **Administration** : connexion, refus sans session, refus d’une origine étrangère, affichage des 251 entrées, des fiches sans PDF, formulaires des chants/catégories/règles/célébrations/contenus et téléchargement de sauvegarde vérifiés. Les API HTTP testent la création de catégories, règles et célébrations, leur publication et les contrôles d’entrée.
- **Recette navigateur** : recherche et fiche réelles, PDF intégré, signalement des paroles absentes, pages guide/pédagogie, préparation, partage par presse-papiers, administration, sélection/retrait et largeurs responsive testés sur des copies temporaires. L’export a été confirmé malgré une catégorie requise manquante; l’archive extraite ne contenait pas de TXT d’avertissement.
- **Export** : ZIP créé avec les données de test; l’export est refusé avec HTTP 422 lorsqu’une partition référencée est absente.
- **Persistance** : processus Node réellement arrêté puis relancé sur la même base temporaire; la session admin, une préparation et son fichier PDF restent disponibles.
- **Sauvegarde/restauration** : sauvegarde réelle créée avec base, stockage et manifestes; tests automatisés valident les empreintes, la restauration, une sauvegarde de sécurité et une restauration dans des dossiers neufs.
- L’archive réelle `backups/chants-messe-backup-20261126T172819Z.zip` (46 854 216 octets) a été restaurée dans un répertoire temporaire : 251 fiches, 140 PDF, migration 7 et `integrity_check=ok` confirmés.
- **Import réel** : essai temporaire effectué avant l’import final, puis import production protégé par une copie préalable de `data/` et `storage/`. Les hashes SHA-256 du classeur et de l’archive source sont identiques avant/après.
- **Données** : `PRAGMA integrity_check` renvoie `ok`; zéro violation de clé étrangère; 251 fiches, 111 sans PDF, 140 PDF présents/signature validée et 189 identités de lignes source distinctes après migration.

## Résultats automatisés

Dernière commande complète :

```powershell
& 'C:\Program Files\nodejs\node.exe' --test
```

Résultat à la dernière exécution : **25 tests réussis, 0 échec**. Ils couvrent l’import Excel/ZIP, les doublons, les liens, le calendrier, les règles, les routes, les contrôles d’entrées, l’authentification, les sessions après redémarrage, la sauvegarde et la restauration.

Des vérifications `node --check` ont également été exécutées sur `server.js`, `src/database.js`, `scripts/import-excel.js`, `scripts/backup.js`, `scripts/restore.js` et les tests.

## Contrôles de sécurité

- Aucun mot de passe admin ou secret par défaut ne permet la connexion. Le premier compte est créé uniquement au démarrage si `ADMIN_PASSWORD` est configuré; aucun compte réel n’a été précréé dans la base importée.
- Mots de passe hachés avec bcryptjs; sessions signées, HTTPOnly/SameSite, `Secure` en production et stockées dans SQLite.
- Le démarrage de production est testé comme refusé sans secret robuste et avec URL non HTTPS/de démonstration.
- Routes admin protégées côté serveur; origine de requête étrangère bloquée; tentatives de login limitées par IP; limites JSON et upload; fichiers stockés sous noms internes.
- Limitation connue : le compteur anti-brute-force est en mémoire et est remis à zéro au redémarrage.
- La production requiert un proxy HTTPS réel. La configuration du proxy et la politique d’accès au QNAP restent à faire par l’exploitant.

## Import et anomalies restantes

- 189 lignes source ont été importées en 251 fiches réparties dans 16 catégories source; la ligne entrée/sortie peut créer deux fiches.
- 140 PDF exacts, non ambigus et valides sont liés; 111 fiches restent sans partition.
- 87 lignes n’avaient pas de nom PDF correspondant exactement; les suggestions restent non appliquées.
- Deux fichiers portant l’extension `.pdf` étaient invalides et sont ignorés; quatre liens audio externes à YouTube sont conservés, sept liens audio sont absents.
- Le classeur ne contient pas les paroles, auteurs ou compositeurs. Les doublons sont conservés sans fusion.
- Le calcul liturgique ne remplace pas un propre diocésain : les fêtes locales non fournies doivent être ajoutées et validées. Les règles liturgiques initiales sont en brouillon.
- La lecture du flux YouTube dépend de l’accessibilité et de la disponibilité de la vidéo externe; un test navigateur a affiché qu’une vidéo était indisponible sur YouTube, mais son lien externe restait visible.

Les listes nominatives des anomalies et associations sont conservées dans [IMPORT_REPORT.md](./IMPORT_REPORT.md) et [IMPORT_REPORT.json](./IMPORT_REPORT.json).

## Environnements non vérifiés

- **QNAP TS-464** : aucun NAS n’était disponible; l’installation, les permissions du partage, Container Station, le proxy TLS et la restauration sur le NAS restent à valider physiquement.
- Les boutons principaux ont été parcourus dans le navigateur intégré sur une copie temporaire de la base réelle. La recette multi-appareils et réseau domestique reste à faire.

## Mise en route Windows

Avec Node.js 22+ :

```powershell
npm ci
Copy-Item .env.example .env
# Définir un ADMIN_PASSWORD unique (12 caractères min.) et un SESSION_SECRET aléatoire (48 caractères min.).
# Pour l’accès local HTTP, mettre NODE_ENV=development.
npm start
```

Ouvrir `http://localhost:3000`, puis se connecter à l’administration avec le mot de passe fourni au premier démarrage.

Tests :

```powershell
npm test
```

Sauvegarde :

```powershell
npm run backup
```

La restauration s’effectue serveur arrêté :

```powershell
npm run restore -- "C:\chemin\vers\sauvegarde.zip"
```

## Interventions obligatoires avant une mise en service publique

1. Créer le fichier `.env` sur le poste/NAS de déploiement, sans copier de secrets dans le dépôt.
2. Définir le secret aléatoire, le mot de passe initial, `PUBLIC_URL` HTTPS, le fuseau et le proxy de confiance.
3. Vérifier les permissions QNAP des dossiers persistants et déployer en suivant [DEPLOYMENT_QNAP.md](./DEPLOYMENT_QNAP.md).
4. Changer le mot de passe initial via l’administration et valider les règles liturgiques locales.
5. Configurer une copie régulière des archives `backups/` hors du NAS, puis effectuer un test de restauration sur une destination de test.
