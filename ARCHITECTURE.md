# Carte du projet

Le navigateur affiche le site. Le serveur lit les chants, vérifie les accès et enregistre les préparations. Les textes et les informations sont dans une base de données. Les partitions sont des fichiers PDF rangés séparément.

```mermaid
flowchart LR
    Personne["Personne qui utilise le site"]
    Pages["Écrans du site · public/"]
    Serveur["Demandes et accès · server.js"]
    Regles["Calendrier et choix de chants · src/"]
    Recherche["Recherche de références · src/lyrics-system.js"]
    Base["Chants, paroles et préparations · data/"]
    PDF["Partitions · storage/"]
    ZIP["Export d’une messe · src/preparation-export.js"]
    Sauvegarde["Copie de sécurité · scripts/backup.js"]

    Personne --> Pages
    Pages <--> Serveur
    Serveur --> Regles
    Serveur --> Recherche
    Serveur --> Base
    Serveur --> PDF
    Serveur --> ZIP
    ZIP --> Base
    ZIP --> PDF
    Base --> Sauvegarde
    PDF --> Sauvegarde
```

## Où regarder

| Pour modifier… | Ouvrir… | Ce que contient le fichier |
| --- | --- | --- |
| L’apparence du site | [public/styles.css](public/styles.css) | Les couleurs, les cartes, les tableaux et l’adaptation au téléphone. |
| Le cadre général du site | [public/index.html](public/index.html) | Le menu, les éléments communs et les fenêtres de dialogue. |
| La préparation, la bibliothèque et les autres pages | [public/app.js](public/app.js) | Les écrans, la navigation et les actions des boutons. |
| Les pages d’aide et les églises | [public/info-pages.js](public/info-pages.js) et [src/churches.js](src/churches.js) | Le guide de préparation, le déroulé de la messe, les horaires et les notes de sonorisation. |
| Les visuels et la police du site | [public/assets/](public/assets/) et [public/fonts/](public/fonts/) | Les pictogrammes SVG, les illustrations et les caractères des Templiers de la connexion. |
| Les formulaires d’administration | [public/admin.js](public/admin.js) | Les chants, les catégories, les règles, les mots de passe et les sauvegardes. |
| Les boutons Audio, PDF et Paroles | [public/song-resources.js](public/song-resources.js) | Les liens et messages affichés selon les ressources disponibles pour un chant. |
| Les éléments partagés par les écrans | [public/ui.js](public/ui.js) et [public/song-tags.js](public/song-tags.js) | Les fenêtres de confirmation, les messages et les étiquettes des chants. |
| Le calendrier d’une messe | [src/liturgy.js](src/liturgy.js) | Les fêtes, les temps liturgiques et la logique des règles. |
| Les chants proposés pour une date | [src/preparation-selection.js](src/preparation-selection.js) | Le choix des catégories, l’ordre des chants proposés et les contrôles à l’enregistrement. |
| La recherche d’un auteur, d’une vidéo ou des paroles | [src/lyrics-system.js](src/lyrics-system.js) | Les catalogues interrogés et la comparaison de leurs résultats avec le chant demandé. |
| La lecture d’une partition ou l’export | [src/partitions.js](src/partitions.js) et [src/preparation-export.js](src/preparation-export.js) | La vérification des PDF et la création du ZIP de la messe. |
| Ce que le navigateur peut demander au serveur | [server.js](server.js) | Les accès et les adresses utilisées pour consulter, ajouter, modifier ou supprimer des données. |
| Le rangement des données et la mise à niveau d’une ancienne base | [src/database.js](src/database.js) | La structure de la base et les mises à niveau appliquées au démarrage. |
| Les psaumes de référence et les compléments des chants | [src/psalms.js](src/psalms.js) et les fichiers `src/song-enrichment*.json` | Le choix du psaume du jour et les paroles, crédits et liens importés par les migrations. |
| Les réglages de l’hébergement | [.env.example](.env.example), [Dockerfile](Dockerfile) et [compose.yaml](compose.yaml) | Les réglages de référence, la construction du conteneur et ses dossiers persistants. |
| Les outils ponctuels | [scripts/](scripts/) | La sauvegarde, la restauration et les outils de contrôle de l’import Excel d’origine. |
| Les vérifications automatiques | [test/](test/) | Des scénarios qui contrôlent les règles, les accès, l’enregistrement, les PDF, l’export et la recherche. |

## Exemple avec la préparation d’une messe

1. Une personne choisit une date dans l’écran de préparation.
2. Le serveur détermine le contexte liturgique et récupère les chants de la bibliothèque.
3. Quand la personne enregistre sa sélection, le serveur vérifie les choix et les garde en base.
4. Si elle demande un export, le serveur vérifie les partitions et prépare le ZIP. Le document Word inclut les paroles disponibles et un lien lorsque les paroles d’une fiche se consultent à la source. Le compteur des chants augmente après l’envoi réussi du ZIP.

Le [guide de démarrage](README.md) explique comment lancer l’application et régler l’hébergement. Le [cahier des charges](Cahier_des_charges.md) conserve le périmètre d’origine. Le [journal des modifications](CHANGELOG.md) et le [statut actuel](PROJECT_STATUS.md) indiquent les évolutions après ce cadrage.
