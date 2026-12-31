# Reprendre Messe builder

Messe builder est le site du groupe scout Mérovée et Carolus de Noisy-le-Grand. Il sert à préparer la liste des chants d’une messe et à exporter les ressources nécessaires à la feuille de chant.

Le code est dans le [dépôt GitHub](https://github.com/Bajyyy/chants-celebrations), sur la branche `finalisation-interface`. Ce guide décrit le fonctionnement livré. L’adresse de production, la version qui y tourne et les personnes qui en ont les accès sont à confirmer pendant la passation.

## 1. Première prise en main

1. Accepte l’invitation au dépôt avec ton propre compte GitHub.
2. Fais-toi confirmer l’adresse du **site qui fait foi** pour les chants et les préparations. Si un site tourne sur Render et un autre sur un NAS, chacun peut avoir ses propres données.
3. Récupère les accès au site et à l’administration par un canal privé. Vérifie que tu peux ouvrir les deux avec les accès prévus.
4. Télécharge une sauvegarde dans **Administration → Sécurité et sauvegardes**. Garde-la dans un espace privé et fais un essai de restauration sur une instance isolée avant une première intervention sur les données du site.
5. Pour travailler sur le code, installe une copie locale en suivant le [README](../README.md). La bibliothèque fournie dans le dépôt suffit pour tester la plupart des parcours.

### Ce que la personne qui passe la main doit transmettre

| À renseigner ensemble | Ce que le nouveau responsable doit obtenir |
| --- | --- |
| Site actif | Adresse HTTPS, hébergeur, nom du service et branche déployée. Désigner l’instance qui contient les données à reprendre si plusieurs sites existent. |
| GitHub | Invitation au dépôt, droit de contribuer et contact d’une personne qui peut gérer les accès ou les clés de déploiement. |
| Hébergement | Accès au tableau de bord Render ou personne habilitée à intervenir sur le NAS. Indiquer comment lancer un déploiement et accéder aux journaux. |
| Données | Date et emplacement de la dernière archive vérifiée. Indiquer où sont stockées la base, les partitions et les copies hors de l’hébergement. |
| Accès au site | Deux mots de passe distincts, un pour le site et un pour l’administration. Transmettre les accès ou confirmer une rotation convenue dans un espace privé. |
| Services externes | Personne responsable de la clé YouTube si elle est utilisée, liste des catalogues de paroles autorisés et références des éventuels comptes de service. |
| Contenu et décisions | Personne qui valide les règles liturgiques, source des horaires, demandes encore ouvertes et dernière modification mise en ligne. |

Partage ce guide et le [message type d’invitation](01-QUOI-PARTAGER.md). L’archive SQLite et PDF, le fichier `.env`, les clés privées et les mots de passe se transmettent hors du dépôt et hors des messages envoyés à une IA.

## 2. Savoir utiliser chaque écran

| Écran | Comment l’utiliser |
| --- | --- |
| **Connexion** | Saisis le mot de passe commun. Les caractères templiers sont un effet d’affichage. L’œil affiche le texte normal. L’accès administrateur se fait ensuite avec un autre mot de passe dans **Administration**. |
| **Accueil** | Ouvre le calendrier avec l’icône dans le champ de date ou saisis les huit chiffres, par exemple `25122026`. Les séparateurs s’ajoutent pendant la saisie et la date est validée automatiquement. Tu peux sélectionner une partie de la date pour la corriger. Le site affiche alors le contexte liturgique et les chants, puis propose un titre que tu peux modifier. Ouvre une catégorie et choisis un chant. Utilise **Modifier** ou **Retirer** sous la sélection. Réorganise les chants dans le récapitulatif avec la poignée ou les flèches. |
| **Catalogue de chants** | Recherche un titre ou un auteur et filtre par catégorie. Coche **Rechercher aussi dans les paroles** pour élargir la recherche aux textes présents dans le catalogue. Les icônes ouvrent l’audio ou la vidéo, la partition et les paroles. Une ressource indisponible est signalée. Si les paroles se lisent sur un site externe, la fiche propose le lien. La bulle d’utilisation apparaît à partir du premier export réussi. |
| **Préparations enregistrées** | Ouvre, partage ou supprime une préparation. Pour la renommer, ouvre-la, modifie son titre et enregistre. Le lien partagé est accessible aux personnes qui ont le mot de passe du site. Les préparations sont communes. Si quelqu’un a enregistré une autre version entre-temps, recharge la version serveur après avoir vérifié tes modifications. |
| **Comment préparer une messe** | Consulte les temps liturgiques, les fêtes et le déroulé de la messe. Le PDF s’ouvre sur le site et le document peut être téléchargé en PDF ou Word. |
| **Églises de Noisy et Gournay** | Consulte adresses, horaires habituels du dimanche, contacts et informations de sonorisation. Les données se modifient dans [`src/churches.js`](../src/churches.js), avec une publication du code ensuite. |
| **Geste et Prière Universelle** | Les deux présentations restent visibles. Chaque partie a deux rubriques repliables pour la méthode et les exemples. Les textes sont à renseigner dans la fonction `gestePage` de [`public/app.js`](../public/app.js). |

### Comprendre la sélection et l’export

- **Visite guidée** propose un exemple lors de la première arrivée sur l’accueil. **Terminer le tuto** mémorise ce choix dans le navigateur. Le menu permet de relancer la visite. La préparation d’exemple ne s’enregistre pas dans la bibliothèque des préparations.

- **Pourquoi ce psaume ?** Le calendrier calcule la célébration et le cycle A, B ou C à partir de la date. Le cycle change au premier dimanche de l’Avent. Le [catalogue](../src/psalm-catalog.json) associe chaque référence à une célébration précise et, selon la fiche, à un cycle. Le champ Auteur « Année A » sert à l’affichage. Le 20 décembre 2026, par exemple, correspond au 4ᵉ dimanche de l’Avent en année B et recommande le Psaume 88.
- **Que signifie un badge ?** Le psaume correspondant remonte dans la liste. Une règle peut déconseiller un chant et expliquer pourquoi, tout en laissant le choix possible. Une règle incompatible peut retirer un chant ou faire omettre une catégorie. Les règles locales demandent une validation avant publication. Sans correspondance exacte pour le psaume, aucune fiche ne reçoit le badge du jour.
- **Enregistrer** conserve le titre, la date et l’ordre des chants dans la base. **Exporter en ZIP** enregistre d’abord la préparation puis vérifie ses partitions. Un chant obligatoire manquant déclenche une confirmation. Une partition requise et indisponible bloque l’export et le message indique le chant concerné.
- **Actualiser la page** déclenche une confirmation du navigateur si la date, le titre ou la sélection de chants a changé depuis le dernier enregistrement.
- **Que contient le ZIP ?** Les partitions, des raccourcis pour certaines références SOS Messe et `Paroles.docx`. Le document Word inclut les paroles disponibles et un lien de consultation si le texte manque et qu’une source existe. Un export réussi ajoute une utilisation par fiche exportée. Le titre automatique devient par exemple `Messe 15.02.2027.zip`. Un suffixe ajouté au titre est conservé. Un titre entièrement personnalisé est repris dans le nom du fichier.

### Administrer le contenu

| Rubrique | Action à effectuer |
| --- | --- |
| **Bibliothèque de chants** | Choisis un titre, une catégorie et un PDF valide pour créer un chant. Pour une fiche existante, ouvre **Modifier** pour corriger ses informations ou remplacer son PDF. Renseigne uniquement les paroles dont la reproduction est autorisée ou ajoute un lien vers la source. Vérifie les propositions de **Rechercher auteur, vidéo et paroles** avant de les appliquer et d’enregistrer le formulaire. |
| **Catégories** | Ajoute une catégorie bonus, renomme une catégorie ou désactive-la. Le renommage conserve les références dans les préparations existantes. |
| **Règles liturgiques** | Choisis la portée, la catégorie ou le chant, le statut et le motif. Enregistre le brouillon, obtiens la validation pastorale si nécessaire et publie. Vérifie ensuite le résultat sur une date qui devrait être affectée. |
| **Sécurité et sauvegardes** | Télécharge une archive, change les mots de passe ou ferme la session administrateur. Un changement du mot de passe général déconnecte les accès du site. Après une restauration, les mots de passe actifs sont ceux de la base restaurée. |

La recherche de vidéos peut utiliser `YOUTUBE_API_KEY`. Les sources externes de paroles sont activées par `AUTHORIZED_LYRICS_PROVIDERS` selon les autorisations du groupe. Les références et les résultats existants restent consultables selon les ressources disponibles.

## 3. Savoir où intervenir

- **Un chant, un PDF, une règle ou une préparation** se modifie sur l’instance concernée. Ces modifications vivent dans sa base et son stockage.
- **Un texte d’interface, un visuel, une couleur, les horaires ou une règle de calcul** se modifient dans le code. La [carte du projet](../ARCHITECTURE.md) indique les fichiers à ouvrir.
- **Un réglage d’hébergement** se gère dans les variables du service ou le `.env` privé du NAS. Le [.env.example](../.env.example) décrit les noms de variables. Le dépôt contient une base initiale et ses PDF. Les mises à jour du site actif ne se recopient pas dans cette base initiale.

### Première modification du code

Installe Node.js 22 ou plus récent et Git. Clone la branche, installe les dépendances et prépare le fichier de configuration local.

```powershell
git clone --branch finalisation-interface https://github.com/Bajyyy/chants-celebrations.git
cd chants-celebrations
npm ci
npm test
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Dans `.env`, règle `NODE_ENV=development`, `ADMIN_PASSWORD` (au moins 12 caractères) et `SITE_PASSWORD` (au moins 8 caractères et différent du précédent). Prends des valeurs de test. Pour obtenir une copie avec le catalogue fourni et tes accès locaux, poursuis dans le même terminal avec ces commandes.

```powershell
$copieLocale = Join-Path (Get-Location) '.nas-runtime/prise-en-main'
node --env-file=.env scripts/init-nas.js $copieLocale
$env:DATA_DIR = Join-Path $copieLocale 'instance/data'
$env:STORAGE_DIR = Join-Path $copieLocale 'instance/storage'
$env:BACKUP_DIR = Join-Path $copieLocale 'backups'
npm start
```

Le script prépare le dossier isolé à sa première exécution. Le serveur initialise les deux accès dans cette copie. Lors d’un prochain démarrage, réutilise le même dossier et les mêmes variables pour retrouver tes données locales.

Sur `http://localhost:3000`, connecte-toi, vérifie que la date est vide, choisis une messe, sélectionne un chant et exporte. Ouvre une préparation enregistrée et vérifie que sa date est conservée. Ouvre ensuite l’administration et une fiche de chant. Utilise une copie locale pour les essais de modification ou de suppression.

Pour publier un changement, récupère la branche, relis le diff, lance `npm test`, puis fais un commit et un push. Sur Render, vérifie dans le tableau de bord si le déploiement automatique de cette branche est activé et contrôle quel commit tourne. Sur le NAS, suis la [mise à jour depuis le dépôt](03-MODIFIER-ET-DEPLOYER.md). Pour une nouvelle installation ou une restauration, suis le [guide QNAP](../DEPLOYMENT_QNAP.md). Le [workflow GitHub](../.github/workflows/nas.yml) vérifie que le site démarre sur Linux amd64 et retrouve ses données après recréation du conteneur.

### Si quelque chose ne fonctionne plus

| Symptôme | Premier contrôle |
| --- | --- |
| Site inaccessible | Ouvre `/api/health` sur l’instance, puis consulte les journaux de l’hébergeur et le dernier déploiement. |
| Mot de passe refusé après restauration | Confirme les accès de l’instance d’origine de l’archive. Sur une base déjà initialisée, les variables de démarrage ne remplacent pas les mots de passe en base. |
| Chant sans PDF ou ZIP bloqué | Ouvre la fiche, puis le PDF. Vérifie que le fichier ou le lien correspond à la bonne partition. Répare la fiche dans Administration. |
| Psaume inattendu | Contrôle d’abord la date, la célébration, le cycle et la référence dans le catalogue. Le [test des psaumes](../test/psalms.test.js) contient des dates repères. |
| Actualisation du code sans retrouver les données attendues | Confirme l’instance utilisée et ses dossiers persistants. Cherche une archive de cette instance avant toute restauration. |

## 4. Message à donner à une autre IA

> Tu reprends le projet Messe builder sur la branche `finalisation-interface`. Commence par lire `AGENTS.md`, `guides/00-PASSATION.md` et `ARCHITECTURE.md`. Consulte `PROJECT_STATUS.md` pour les limites connues et les guides de déploiement uniquement si la tâche porte sur l’hébergement. Vérifie l’état Git avant de modifier les fichiers et tiens compte des changements locaux. Utilise la bibliothèque de référence ou une instance isolée pour les tests. Pour chaque changement, vérifie le parcours concerné et suis les règles de commit et de push du dépôt. Les configurations de production et les secrets restent dans les espaces privés de leurs responsables.

À la fin de la passation, le nouveau responsable doit pouvoir expliquer où vit chaque type de donnée, ouvrir les deux accès, faire un test sur une copie locale et identifier qui peut publier une mise à jour ou restaurer une sauvegarde.
