# Chants de messe SGDF

Application web responsive pour consulter une bibliothèque de chants, préparer et partager une messe, administrer les contenus et exporter les partitions.

## Fonctionnalités

- Interface refondue : navigation latérale rétractable/mobile, préparation directe, bibliothèque en lignes, fiches et administration organisée en sections.
- Recherche accent-insensible, filtres par catégorie et fiches détaillées avec paroles, partition PDF et lien audio.
- Accès directs Audio/PDF/Paroles depuis la préparation, la bibliothèque et le récapitulatif; les ressources absentes sont signalées sans lien actif.
- Préparations partagées par URL : création, enregistrement à chaque étape, réouverture, modification, suppression et gestion des conflits de révision.
- Calendrier liturgique général français avec saisons, cycles, fêtes et solennités calculables. Les propres locaux inconnus restent signalés comme incertains.
- Règles administrables avec les statuts recommandé, déconseillé et incompatible; seules les règles publiées sont appliquées.
- Célébrations exceptionnelles soumises à validation administrative.
- Export ZIP des partitions disponibles et des paroles DOCX/TXT; une catégorie requise manquante déclenche une confirmation dans l’interface.
- Administration des chants, catégories, contenus, règles, célébrations et mot de passe.
- Bibliothèque réelle : 251 fiches et 226 PDF locaux valides. Après confirmation des droits, 86 PDF issus du classeur ont été téléchargés et associés à 109 fiches par provenance exacte; 249 chants ont maintenant un PDF local vérifié. Deux liens Excel ne renvoient pas un PDF (contenu non-PDF/JPEG). Voir le [rapport exhaustif](./PDF_LINK_CONTROL_REPORT.md), le [rapport des téléchargements](./PDF_DOWNLOAD_REPORT.md), le [rapport des doublons](./PDF_DUPLICATES_REPORT.md) et le [rapport JSON](./PDF_LINK_CONTROL_REPORT.json).
- Sauvegardes ZIP contenant la base SQLite et tous les fichiers, avec manifeste SHA-256; restauration contrôlée et copie de sécurité.

## Technologies et données

- Node.js 22, Express 5, SQL.js/SQLite.
- Sessions d’administration persistées dans SQLite; mots de passe hachés avec bcryptjs.
- PDF stockés dans `storage/`, base dans `data/application.sqlite`.
- Frontend HTML/CSS/JavaScript sans framework.
- Docker Compose et image Linux `amd64`, compatible avec le QNAP TS-464.

## Lancement sous Windows 11

Prérequis : Node.js 22 LTS ou supérieur.

Depuis PowerShell, dans le dossier du projet :

```powershell
npm ci
Copy-Item .env.example .env
```

Modifier `.env` : définir un `ADMIN_PASSWORD` unique d’au moins 12 caractères, et un `SESSION_SECRET` aléatoire d’au moins 48 caractères. Pour une utilisation locale en HTTP, régler `NODE_ENV=development`; `PUBLIC_URL` n’est alors pas nécessaire. Ne partagez pas le fichier `.env`.

```powershell
npm start
```

Ouvrir `http://localhost:3000`. Le premier démarrage crée le compte administrateur à partir de `ADMIN_PASSWORD`; ensuite, changer cette variable ne réinitialise pas le mot de passe stocké. Modifier le mot de passe depuis l’administration.

Mode développement avec redémarrage automatique :

```powershell
npm run dev
```

## Tests

```powershell
npm test
```

Dernière exécution : **25 tests réussis, 0 échec**. La suite couvre l’import, le calendrier, le moteur de règles, les routes, les sessions persistantes, les sauvegardes et restaurations. Une recette navigateur complémentaire a couvert la préparation, la recherche de la bibliothèque réelle, les modales PDF/audio/paroles, la confirmation d’export et l’absence de débordement horizontal. Le build et le redémarrage Docker Compose ont également été vérifiés avec des volumes temporaires isolés.

Les tests utilisent des bases et des fichiers temporaires et ne remplacent pas les données de `data/` ou `storage/`. Le déploiement réel sur QNAP reste à vérifier dans Container Station.

## Import et rapports

L’import définitif de la source fournie a déjà été effectué. Ne relancez pas `--execute --allow-production` : l’importateur refuse volontairement toute base qui contient déjà des chants.

Pour réexaminer les sources sans les modifier ni toucher aux données :

```powershell
node scripts\import-excel.js --workbook "import\Index chants de messe (1).xlsx" --pdf-zip "import\Chants-20261126T164817Z-1-001.zip" --report IMPORT_REPORT.json --markdown IMPORT_REPORT.md
```

Les fiches sans partition restent gérables par l’administration et visibles avec la ressource PDF désactivée; les suggestions de correspondance ne sont pas appliquées. Les originaux Excel et ZIP ne sont jamais modifiés.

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
Copy-Item .env.example .env
# Définir les secrets, PUBLIC_URL HTTPS et NODE_ENV=production dans .env.
docker compose up --build -d
docker compose logs -f chants-messe
```

Les volumes hôtes `data/`, `storage/` et `backups/` survivent au remplacement des conteneurs. `docker compose down` ne les supprime pas; ne pas utiliser `down -v` comme procédure de mise à jour.

Les étapes complètes de configuration Docker, HTTPS, sauvegarde, restauration et mise à jour du QNAP sont dans [DEPLOYMENT_QNAP.md](./DEPLOYMENT_QNAP.md). La présentation des dossiers et composants est dans [CODE_STRUCTURE.md](./CODE_STRUCTURE.md). L’état des validations et les limitations sont récapitulés dans [FINAL_VALIDATION.md](./FINAL_VALIDATION.md) et le bilan de la refonte dans [FINAL_REDESIGN_REPORT.md](./FINAL_REDESIGN_REPORT.md).
