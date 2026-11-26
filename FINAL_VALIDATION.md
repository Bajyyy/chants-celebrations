# Validation finale

Date de validation : 26 novembre 2026. Les contrôles applicatifs sont locaux; aucun QNAP ni moteur Docker n’était accessible.

## Fonctions livrées et recette effectuée

- **Bibliothèque** : 251 fiches chargées dans la base; recherche accent-insensible, fiche détaillée, notice explicite « Paroles absentes », lien audio et partition testés. Les chants sans partition valide sont masqués des parcours publics et restent disponibles à l’administration.
- **Préparations** : création, enregistrement, réouverture par URL partagée, modification, suppression et conflit de révision testés par tests HTTP et dans le navigateur.
- **Calendrier et sélection** : saisons, fêtes, solennités, changements de cycle et dates représentatives testés; contexte local inconnu signalé comme incertain. Les règles brouillon/publiées et les trois statuts sont vérifiés.
- **Administration** : connexion, refus sans session, refus d’une origine étrangère, affichage des 251 entrées, des fiches sans PDF, formulaires des chants/catégories/règles/célébrations/contenus et téléchargement de sauvegarde vérifiés. Les API HTTP testent la création de catégories, règles et célébrations, leur publication et les contrôles d’entrée.
- **Recette navigateur** : recherche et fiche réelles, PDF intégré, signalement des paroles absentes, formulaire admin pour compléter une partition sur une copie de test, pages guide/pédagogie, préparation et presse-papiers du lien testés. Un clic sur l’export a obtenu HTTP 200 et `application/zip`.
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

Résultat à la dernière exécution : **18 tests réussis, 0 échec**. Ils couvrent l’import Excel/ZIP, les doublons, les liens, le calendrier, les règles, les routes, les contrôles d’entrées, l’authentification, les sessions après redémarrage, la sauvegarde et la restauration.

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

## Tests non exécutés / environnements indisponibles

- **Docker Compose** : non exécuté, Docker n’est pas disponible dans cet environnement. La configuration `linux/amd64` et les volumes sont fournis, mais le build doit être validé sur un poste équipé de Docker.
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
