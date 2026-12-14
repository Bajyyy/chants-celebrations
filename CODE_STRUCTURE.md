# Structure du projet

L’application est un site web unique : le serveur Node.js fournit l’interface, l’API et les ressources au navigateur.

## Les dossiers principaux

- `public/` : pages, styles et code exécuté dans le navigateur. `app.js` gère les pages et les interactions; les modules voisins fournissent notamment les liens AELF et les messages liturgiques.
- `src/` : base SQLite, migrations, règles et calcul du calendrier, gestion des sessions et des associations liturgiques.
- `scripts/` : opérations ponctuelles de sauvegarde, restauration et import initial Excel/ZIP.
- `test/` : tests automatisés du calendrier, des règles, de l’import, de l’API, de la sécurité et de la sauvegarde/restauration.
- `data/` : base persistante `application.sqlite` (préparations, bibliothèque, règles et administration).
- `storage/` : partitions PDF et autres fichiers associés aux chants.
- `backups/` : archives de sauvegarde complètes. Ce dossier doit être copié périodiquement vers un autre emplacement.
- `import/` : classeur et archive sources conservés pour référence; ils ne sont pas utilisés au démarrage normal.

## Les fichiers importants

- `server.js` : démarre Express, valide la configuration, expose l’API et sert les fichiers publics.
- `public/index.html`, `public/app.js`, `public/styles.css` : structure, interactions et apparence de l’interface.
- `src/database.js` : schéma relationnel et migrations versionnées; ne pas remplacer ni réinitialiser la base pour mettre à jour l’application.
- `src/liturgy.js` : calendrier et moteur de sélection; les décisions de présentation n’en changent pas les règles.
- `scripts/backup.js` et `scripts/restore.js` : sauvegarde et restauration de la base et des fichiers avec vérifications d’intégrité.
- `Dockerfile` : construit l’image Linux de l’application.
- `compose.yaml` : décrit le service, le port et les montages persistants pour Docker.
- `.env.example` : modèle de configuration sans secrets. Le fichier privé `.env` contient la configuration réelle et ne doit pas être partagé.
- `package.json` et `package-lock.json` : commandes et versions verrouillées des dépendances.

## L’API et les données

Le navigateur appelle les routes JSON de même origine définies dans `server.js` (`/api/songs`, `/api/preparations`, `/api/liturgy`, `/api/admin`, entre autres). Le navigateur ne lit jamais directement SQLite ni les chemins de fichiers du NAS. Les partitions sont servies par une route qui vérifie le chant demandé.

SQLite contient les enregistrements et les relations; les PDF restent des fichiers dans `storage/`. Docker monte `data/`, `storage/` et `backups/` depuis l’hôte, pour qu’ils survivent au remplacement du conteneur.

## Tests

Depuis le dossier du projet, `npm test` lance les tests avec Node.js. Les tests qui démarrent un serveur ou restaurent une sauvegarde utilisent des dossiers temporaires. Ne supprimez pas les répertoires persistants du projet pour « nettoyer » les tests.
