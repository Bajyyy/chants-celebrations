# Audit descriptif de l’interface actuelle

**Date :** 26 novembre 2026  
**Périmètre :** inventaire et description uniquement. Aucun code ni fonctionnalité n’a été modifié.

## Méthode et limites d’observation

L’inventaire s’appuie sur `public/index.html`, `public/styles.css` et les vues produites par `public/app.js`, comparés au [cahier des charges fonctionnel](./Cahier_des_charges.md), à la [spécification visuelle](./DESIGN_SPEC.md), à [PROJECT_STATUS.md](./PROJECT_STATUS.md), à [ARCHITECTURE.md](./ARCHITECTURE.md) et à la [maquette de référence](./design/references/maquette-reference.jpeg).

La page navigateur partagée sur `http://127.0.0.1:4173/#prepare` renvoyait `chrome-error://chromewebdata/` au moment de l’audit. Les observations ci-dessous décrivent donc les éléments construits par le code et les styles actuels ; elles ne prétendent pas être une inspection visuelle en direct de cette instance. Les éléments dont l’apparition dépend des données, de la connexion ou du contexte sont identifiés comme tels.

La maquette montre une identité bleu marine et crème, une signature illustrée SGDF, des écrans d’exemple et des accès visuels à l’audio/PDF. Elle est une référence de direction graphique, pas une preuve des fonctionnalités déjà visibles dans l’application.

## 1. Structure commune

### Rôle

Donner accès aux rubriques de l’application et héberger le contenu de la rubrique sélectionnée.

### Éléments visibles

- Une barre supérieure verte, haute de 64 px, avec un bouton hamburger visible sur petit écran et la marque textuelle « Chants de messe ».
- Une barre de navigation horizontale vert foncé avec six liens : « Préparer une messe », « Bibliothèque », « Préparations enregistrées », « Guide liturgique », « Comment préparer une messe » et « Administration ».
- Un état actif de navigation différencié par un fond translucide.
- Une zone centrale de contenu, limitée à 1 180 px, qui reçoit chaque page.
- Un message temporaire commun (toast) en bas à droite, utilisé pour les retours d’action.
- Sur petit écran, la navigation se masque et le hamburger l’ouvre en panneau superposé.

### Redondances ou éléments dont l’utilité peut être arbitrée

- La marque « Chants de messe » et le lien « Préparer une messe » conduisent tous deux au parcours de préparation ; leur proximité visuelle peut être perçue comme deux accès au même point.
- La rubrique « Administration » est dans la même barre que les rubriques publiques. Le contenu est protégé par connexion, mais son emplacement ne la sépare pas visuellement des fonctions publiques.
- Il n’y a ni pied de page, ni raccourci d’accueil distinct, ni repère de progression.

### Éléments utiles mais mal présentés

- La barre de navigation contient tous les accès principaux, mais, sur ordinateur, elle reste une bande horizontale plutôt qu’une barre latérale rétractable.
- Sur téléphone, le menu devient une colonne superposée, mais aucun indicateur de sous-rubrique ou sous-menu n’est prévu.
- L’identité graphique est portée essentiellement par les couleurs et le nom ; le code ne montre ni logo, ni illustration, ni signature SGDF.
- Le toast est commun et peut afficher des résultats d’enregistrement, des erreurs et des consignes ; sa position fixe peut masquer une partie de l’écran sur téléphone.

### Incohérences graphiques et ergonomiques

- Palette actuelle : vert `#235a43`, vert foncé `#173d2e`, fond de page blanc, texte vert/noir. La spécification et la maquette orientent vers un bleu marine dominant, un fond crème et des accents différenciés.
- La maquette emploie pictogrammes et illustrations ; l’interface actuelle est majoritairement textuelle, avec le seul hamburger en pictogramme de navigation.
- La typographie est le système par défaut du navigateur (`system-ui`), sans typographie de marque distincte.
- Le code CSS n’a qu’un seuil responsive principal à 760 px. La barre horizontale peut défiler, mais le rendu tablette n’a pas de comportement de barre latérale rétractable défini.
- Les rubriques à destination des utilisateurs et l’administration ont un niveau visuel similaire.

### Interactions disponibles

- Navigation par liens et ancres de page ; l’URL indique la rubrique et, pour une préparation, son identifiant.
- Le hamburger ouvre/ferme la navigation mobile ; le changement de page ferme le menu.
- Retour visuel via toast après plusieurs actions.
- État actif du lien courant dans la navigation.

## 2. Page « Préparer une messe »

### Rôle

Choisir une date, consulter le contexte liturgique, choisir les chants par catégorie, puis enregistrer, partager ou exporter la préparation.

### Éléments visibles

- Titre « Préparer une messe ».
- Avis sur le partage des préparations : toute personne ayant accès au site peut consulter, modifier ou supprimer une préparation, laquelle ne doit pas contenir de données personnelles.
- Champs « Date de messe » et « Titre ».
- Sélecteur « Célébration particulière validée (facultative) », avec « Calendrier général » comme choix par défaut et les célébrations validées de la date.
- Carte de contexte : temps liturgique, type de journée ou célébration, année liturgique et résumé.
- Message d’incertitude si le contexte local est incomplet.
- Note sur les règles ou calendriers locaux lorsque le contexte en fournit une.
- Liste d’incompatibilités et de motifs lorsqu’il y en a.
- Boutons « Enregistrer » et « Exporter en ZIP » placés avant les catégories.
- Sections « Catégories principales » et « Catégories bonus ».
- Une carte par catégorie compatible ; le nom de la catégorie indique si elle est obligatoire ou bonus.
- Motif visible pour une règle déconseillée ou recommandée.
- Liste de chants affichée dans chaque catégorie ; les listes sont toutes rendues dans la page, plutôt qu’ouverte une par une.
- Dans chaque ligne de chant : titre en texte non cliquable, auteur ou « Auteur inconnu », bouton « Fiche, audio et partition » et bouton « Choisir ».
- Texte « Pas de chants disponibles » lorsqu’une catégorie n’a aucun chant affichable.
- Section « Récapitulatif » en bas : alerte des catégories obligatoires sans chant, texte d’état vide ou liste ordonnée des sélections.
- Dans le récapitulatif : poignée de déplacement `≡`, nom de catégorie, titre chargé et bouton « Supprimer ».

### Redondances ou éléments dont l’utilité peut être arbitrée

- L’information de partage public apparaît sur la page de préparation et sur la liste des préparations enregistrées. Elle est pertinente dans les deux contextes, mais le texte complet est répété.
- Le contexte peut afficher simultanément une alerte d’incertitude et une note générale sur les données diocésaines/locales ; selon la date, ces textes peuvent se recouvrir.
- Les boutons « Fiche, audio et partition » répétés pour chaque chant occupent l’espace d’action de chaque ligne ; l’audio, la partition et les paroles ne sont pas chacun exposés comme action distincte.
- Le sélecteur de célébration est utile pour choisir une exception validée, mais coexiste avec le résumé du calendrier général et l’explication de ses limites.

### Éléments utiles mais mal présentés

- La date et le titre sont visibles en haut, mais l’état général de la préparation n’est présenté qu’en bas.
- Les catégories sont toutes développées et chargent leurs chants simultanément ; avec une bibliothèque importante, la page s’allonge fortement et la sélection demande du défilement.
- Les états « non renseignée », « sélectionnée », « indisponible » et « incompatible » ne disposent pas tous d’un traitement visuel autonome : une incompatibilité masque la carte ; une catégorie vide affiche un texte ; une sélection est surtout révélée dans le récapitulatif.
- L’action de choix remplace la sélection de la catégorie et actualise le récapitulatif, mais la carte de catégorie ne montre pas de résumé compact de la sélection juste sous son intitulé.
- L’enregistrement et l’export sont placés avant les choix alors que le récapitulatif qui avertit des catégories manquantes est après les choix.
- L’export enregistre d’abord la préparation puis lance le téléchargement ; l’utilisateur voit l’action comme un bouton unique « Exporter en ZIP ».
- Les catégories obligatoires sans chant apparaissent dans le récapitulatif ; le texte indique que l’export reste autorisé.
- Le récapitulatif n’offre pas d’accès direct au chant, à son audio, à sa partition ou à ses paroles.
- Les lignes de sélection ne donnent pas accès au titre cliquable ouvrant la fiche complète ; il faut utiliser le bouton séparé.

### Incohérences graphiques et ergonomiques

- Le sélecteur « Célébration particulière validée » et la note expliquant le calendrier général sont explicitement signalés dans la spécification visuelle comme éléments à retirer de l’interface, alors qu’ils sont présents aujourd’hui. La gestion des exceptions existe réellement et son point d’accès doit donc être arbitré avant toute suppression.
- Les catégories sont des cartes ouvertes, non des lignes ou menus repliables ; les chants restent visibles simultanément.
- Les boutons d’action apparaissent au-dessus de la sélection, tandis que le récapitulatif est en fin de page.
- Le thème vert/blanc et les cartes standard diffèrent de l’encadré bleu/crème illustré dans la maquette.
- Le classement des chants sélectionnés se fait par glisser-déposer HTML ; le CSS ne montre pas de mécanisme alternatif pour le tactile.
- Les éléments de statut reposent surtout sur du texte et des classes de style ; les couleurs de temps liturgiques envisagées dans la spécification ne sont pas appliquées dans cette page.
- Le texte de partage est long par rapport à l’action principale et apparaît avant la date.

### Interactions disponibles

- Modifier la date, le titre et la célébration particulière ; la date et la célébration actualisent le contexte et les catégories.
- Choisir un chant ; un seul chant par catégorie est conservé dans la sélection.
- Le même chant source choisi pour l’entrée est désactivé à l’envoi.
- Ouvrir la fiche chant depuis une ligne de catégorie.
- Enregistrer à tout moment ; une préparation nouvelle reçoit une URL avec identifiant.
- Réenregistrer une préparation existante ; une révision obsolète affiche un conflit et une action explicite pour recharger la version serveur.
- Supprimer une sélection depuis le récapitulatif.
- Réordonner la sélection par glisser-déposer.
- Exporter en ZIP ; l’export enregistre d’abord et affiche les erreurs si un fichier requis manque.

## 3. Page « Bibliothèque »

### Rôle

Rechercher et filtrer les chants disponibles, puis accéder à leur fiche et à leur partition.

### Éléments visibles

- Titre « Bibliothèque ».
- Champ de recherche « Titre, auteur ou compositeur ».
- Sélecteur de catégorie avec l’option « Toutes les catégories » et les catégories actives.
- Zone de résultats en grille de cartes.
- Dans chaque carte : titre, catégorie, auteur/compositeur ou leurs valeurs de remplacement et bouton « Voir la partition ».
- Message « Aucun chant ne correspond à cette recherche » lorsque la recherche ne donne rien.
- Aucun nombre de résultats ni badge de temps liturgique n’est rendu par cette vue.

### Redondances ou éléments dont l’utilité peut être arbitrée

- Le résultat montre catégorie, auteur et compositeur sur plusieurs lignes, puis un seul bouton ; la fiche affiche ensuite de nouveau ces métadonnées.
- Le libellé de bouton « Voir la partition » ne décrit pas l’action réelle : il ouvre la fiche complète contenant aussi les liens audio, les paroles et la partition.

### Éléments utiles mais mal présentés

- La recherche et le filtre sont regroupés en haut, mais aucun compte de résultats, ordre de tri visible ou indication de filtre actif n’accompagne la liste.
- La recherche est utile et réactive à chaque saisie, mais l’affichage en cartes crée une liste en grille, moins adaptée à une longue bibliothèque que des lignes comparables.
- L’accès audio et aux paroles n’est pas direct depuis le résultat.
- Le titre est présenté comme un titre de carte non interactif ; le seul point d’entrée est le bouton.
- Les temps liturgiques associés ne sont pas affichés. L’application n’affiche donc ni indication visuelle, ni libellé de temps dans les résultats.
- Les chants sans partition valide ne sont pas dans les résultats publics, conformément à la contrainte fonctionnelle du catalogue ; ils ne sont pas signalés ici comme absents.

### Incohérences graphiques et ergonomiques

- La grille de cartes contredit la consigne de la spécification visuelle : présentation exclusivement en lignes, sans bascule de mode.
- Le bouton dit « Voir la partition », mais conduit à une fiche plus large ; l’attente de navigation et l’action visible ne concordent pas.
- Le style des cartes de bibliothèque est identique aux cartes génériques utilisées ailleurs ; la hiérarchie titre/catégorie/ressources est peu différenciée.
- Aucun indicateur ne distingue une recherche en cours, une liste vide par défaut et une recherche sans résultat, au-delà du texte vide.
- La maquette de référence prévoit une recherche, un filtre identifiable et un nombre de résultats ; seul le champ et le filtre existent.

### Interactions disponibles

- Saisir une recherche dans le titre, l’auteur ou le compositeur ; la recherche est insensible aux accents et à la casse côté serveur.
- Filtrer par une catégorie ; chaque modification actualise les résultats.
- Ouvrir la fiche d’un chant par « Voir la partition ».

## 4. Fiche complète d’un chant

### Rôle

Regrouper les métadonnées, les paroles et les ressources d’un chant dans la vue consultable depuis la bibliothèque ou la préparation.

### Éléments visibles

- Lien/bouton de retour « ← Bibliothèque ».
- Titre du chant.
- Catégorie, auteur et compositeur ; les champs absents sont remplacés par « Auteur inconnu » ou « Compositeur inconnu ».
- Lecteur YouTube intégré si le lien est reconnu comme YouTube.
- Lien externe vers YouTube ou vers l’audio externe ; sinon, texte « Aucun lien audio ».
- Paroles, ou texte « Paroles absentes ».
- Titre de section « Partition PDF » et lecteur PDF intégré.

### Redondances ou éléments dont l’utilité peut être arbitrée

- Pour un chant YouTube, le lecteur intégré et le lien « Ouvrir sur YouTube » donnent deux voies de lecture ; elles sont complémentaires, mais apparaissent côte à côte.
- Les paroles absentes restent explicitement signalées ; l’emplacement demeure même lorsque la donnée n’existe pas.
- Le bouton de liste « Voir la partition » mène à une page plus complète, ce qui ajoute une étape pour un utilisateur qui veut uniquement le PDF.

### Éléments utiles mais mal présentés

- Les ressources sont présentes, mais regroupées successivement dans une page verticale ; il n’existe pas de bloc ou d’actions rapides dédiées qui les distinguent clairement.
- Les infos de temps liturgique, citées dans la spécification comme élément attendu de la fiche, ne sont pas rendues.
- Le retour pointe vers `#library` sans stocker visiblement les critères précédents de recherche/filtre dans la route ; le retour reconstruit donc la bibliothèque.
- La fiche ne possède pas de route propre à l’identifiant du chant : elle remplace le contenu de la page bibliothèque.

### Incohérences graphiques et ergonomiques

- Le lien de retour vers la bibliothèque est le seul repère de navigation local ; le titre et les ressources ne disposent pas d’une présentation unifiée en sections/cartes dans le code.
- L’iframe PDF occupe 70 % de la hauteur de la fenêtre ; l’iframe YouTube a une largeur maximale dédiée. Ces deux ressources ont des proportions et traitements différents.
- La vue conserve l’apparence de l’application générale et ne reprend pas les accès audio/PDF en pictogrammes de la maquette.

### Interactions disponibles

- Retour vers la bibliothèque.
- Lecture dans le lecteur YouTube lorsque l’intégration est disponible.
- Ouverture de l’audio dans un nouvel onglet.
- Consultation du PDF dans un iframe.
- Depuis une catégorie de préparation ou un résultat bibliothèque, ouverture de cette fiche.

## 5. Page « Préparations enregistrées »

### Rôle

Retrouver et partager les préparations communes, les rouvrir dans le parcours, ou les supprimer.

### Éléments visibles

- Titre « Préparations enregistrées ».
- Avis : les préparations sont communes, modifiables/supprimables par toute personne, et leur lien peut être copié.
- Deux onglets : « En cours » et « Précédentes ».
- Tableau des résultats avec colonnes Titre, Date et Actions.
- Pour chaque préparation : titre, date, lien « Ouvrir », bouton « Copier le lien », bouton « Supprimer ».
- État vide contextualisé par onglet.

### Redondances ou éléments dont l’utilité peut être arbitrée

- L’avis de partage répète le message de la page de préparation.
- L’action « Ouvrir » et l’action « Copier le lien » sont deux actions sur la même URL, l’une naviguant dans le site et l’autre copiant l’adresse.

### Éléments utiles mais mal présentés

- Le classement en cours/précédentes est visible par onglets, mais aucun nombre d’éléments n’est associé à chaque onglet.
- Les actions sont juxtaposées sur chaque ligne de tableau ; cette densité peut devenir difficile à lire sur téléphone.
- La date de classement est recalculée côté serveur au chargement ; l’onglet ne se met pas automatiquement à jour pendant que la page reste ouverte lorsque le jour change.
- La confirmation de suppression est native au navigateur et n’est pas présentée dans le système de messages de l’interface.

### Incohérences graphiques et ergonomiques

- La table a une apparence distincte des cartes de la préparation et de la bibliothèque, sans élément commun visuel pour identifier une préparation sauvegardée.
- Sur mobile, la table devient un bloc à défilement horizontal ; les actions restent sous forme de trois commandes en ligne.
- Le bouton « Supprimer » utilise le style rouge générique ; aucun autre contexte n’indique l’importance durable ou l’impact partagé de cette suppression.

### Interactions disponibles

- Basculer entre préparations en cours et précédentes.
- Ouvrir une préparation via son lien direct.
- Copier l’URL de partage dans le presse-papiers ; un toast confirme la copie.
- Supprimer une préparation après confirmation navigateur ; la liste est ensuite rechargée.

## 6. Page « Guide liturgique »

### Rôle

Présenter le texte de guide éditorial et les règles publiées que le moteur utilise.

### Éléments visibles

- Titre du guide enregistré, ou titre de remplacement « Guide liturgique ».
- Texte éditorial du guide.
- Une carte par règle publiée : titre, nature officielle/locale, statut recommandé/déconseillé/incompatible, motif.
- État vide « Aucune règle publiée » si aucune règle n’est active.

### Redondances ou éléments dont l’utilité peut être arbitrée

- Le motif de règle peut répéter une partie du titre ou du texte général du guide ; cela dépend du contenu saisi par l’administrateur.
- Les règles et leur statut sont également visibles comme avertissements dans le parcours de préparation lorsqu’elles correspondent au contexte ; cette répétition sert deux besoins distincts.

### Éléments utiles mais mal présentés

- Les règles sont affichées en cartes génériques en grille ; aucune séparation visuelle par nature, portée, catégorie, célébration ou statut n’est visible dans cette page.
- La page n’affiche pas la portée de la règle dans la vue publique, même si elle est configurable dans l’administration.
- La distinction officielle/locale est textuelle en gras, sans badge graphique spécifique.

### Incohérences graphiques et ergonomiques

- Les cartes suivent le même style générique que la bibliothèque, alors que le contenu a une hiérarchie informationnelle différente.
- Si plusieurs règles ont un motif long, les cartes peuvent devenir de grands blocs de texte sans résumé ou regroupement.
- L’interface de lecture du guide et l’édition de son contenu sont séparées (lecture publique ici, champs d’édition dans l’administration).

### Interactions disponibles

- Consultation du titre et du corps éditorial.
- Lecture de chaque règle actuellement publiée.
- Navigation vers les autres rubriques via la navigation générale.

## 7. Page « Comment préparer une messe »

### Rôle

Fournir un contenu pédagogique sur la préparation et les temps liturgiques, sans effet sur les règles de sélection.

### Éléments visibles

- Titre éditorial, actuellement « Comment préparer une messe » si le titre stocké est absent.
- Texte pédagogique administrable.
- Quatre cartes fixes : Avent, Carême, Temps pascal, Temps ordinaire, avec un bref résumé de chaque temps.

### Redondances ou éléments dont l’utilité peut être arbitrée

- La description de certains temps ou des règles associées peut également apparaître dans le contexte de préparation et/ou le guide.
- Le texte éditorial de la page et les quatre cartes fixes peuvent couvrir les mêmes temps ; le contenu effectif détermine si la répétition est importante.

### Éléments utiles mais mal présentés

- Les cartes expliquent les quatre temps indiqués, mais la vue ne présente pas le déroulement d’une messe ni la fonction de chaque catégorie de chant.
- Il n’y a pas de lien ou de navigation thématique entre les cartes et une catégorie de chants.
- Le corps pédagogique est une seule zone de texte suivie de cartes fixes, sans chapitrage ou sommaire.

### Incohérences graphiques et ergonomiques

- Les cartes des saisons sont fixes dans le code tandis que le titre et le corps sont modifiables dans l’administration ; l’ensemble mélange contenu éditorial géré et contenu statique.
- Cette page et le guide liturgique utilisent des cartes génériques et du texte, malgré des objectifs distincts (explication pédagogique vs règles réellement appliquées).

### Interactions disponibles

- Consultation du contenu pédagogique.
- Navigation générale vers les autres pages.
- Édition du titre et du corps de cette page depuis l’administration, sans interaction d’édition directement dans cette vue.

## 8. Page « Administration » — état non authentifié

### Rôle

Présenter le point d’accès sécurisé aux outils de gestion.

### Éléments visibles

- Titre « Administration ».
- Si le compte existe : avis « Accès réservé à l’administrateur ».
- Si aucun compte n’est configuré : avertissement sur la variable `ADMIN_PASSWORD` et le premier démarrage.
- Carte de connexion avec champ « Mot de passe » et bouton « Se connecter ».
- Message de refus ou d’erreur affiché par toast.

### Redondances ou éléments dont l’utilité peut être arbitrée

- Le titre « Administration » est déjà présent dans la navigation ; il est toutefois nécessaire comme titre de la vue.
- L’avertissement de première configuration apparaît dans la page et donne une consigne d’exploitation qui peut être rare après l’initialisation.

### Éléments utiles mais mal présentés

- L’accès admin est placé dans la navigation publique, puis distingué seulement par le formulaire de connexion.
- Le retour d’une erreur de connexion passe par un toast commun à toutes les pages et non par un message associé au champ.

### Incohérences graphiques et ergonomiques

- La carte de connexion utilise le style générique ; aucune identité graphique de zone administrative n’est visible.
- Aucun repère de verrouillage ou d’état de session n’apparaît hors des textes.

### Interactions disponibles

- Saisir un mot de passe et soumettre le formulaire.
- Après authentification réussie, accéder au contenu administrateur.
- Afficher l’erreur de connexion via toast.

## 9. Page « Administration » — état authentifié

### Rôle

Gérer les chants, fichiers, catégories, célébrations, règles, contenus éditoriaux, mot de passe et sauvegardes.

### Éléments visibles

- Titre « Administration ».
- Boutons « Se déconnecter » et « Télécharger une sauvegarde ».
- Grille en tête de page avec :
  - formulaire de changement de mot de passe ;
  - formulaire d’ajout/modification d’un chant : titre, catégorie, auteur, compositeur, lien audio, PDF, paroles, boutons d’enregistrement/annulation ;
  - formulaire d’ajout de catégorie bonus.
- Section « Bibliothèque administrable » avec texte explicatif et tableau des chants : titre, auteur/compositeur, catégorie, état de la partition, activité/statut et actions modifier/désactiver/réactiver.
- Section « Catégories » avec explication de préservation des références et tableau : catégorie, type, état, renommer, activer/désactiver pour les catégories bonus.
- Section « Célébrations particulières » avec texte explicatif, formulaire date/intitulé/type/nature/notes, enregistrement en brouillon et tableau date/célébration/état/actions modifier/valider ou retirer.
- Section « Règles liturgiques » avec texte explicatif, formulaire titre/nature/statut/portée temporelle/catégorie/chant/célébration/dates de validité/motif/source, boutons enregistrer/annuler, tableau des règles et actions modifier/publier/désactiver.
- Section « Contenus éditoriaux » avec champs de titre et corps pour le guide et la page pédagogique, et un bouton de sauvegarde pour chacun.
- États vides dans les tables lorsqu’il n’existe aucune entrée correspondante.

### Redondances ou éléments dont l’utilité peut être arbitrée

- Les données d’un chant sont présentes dans le formulaire d’édition et dans le grand tableau de la bibliothèque ; ce sont respectivement un formulaire et un inventaire, mais leur proximité ajoute du contenu à une page déjà longue.
- Les catégories sont affichées dans la liste de sélection des chants, dans la section catégories et dans les formulaires de règles.
- Les règles et les célébrations sont à la fois gérées ici et affichées dans le Guide ou la préparation selon leur publication.
- Les textes informatifs au-dessus des sections réexpliquent certaines règles déjà communiquées par les libellés de statut ou les actions.

### Éléments utiles mais mal présentés

- Tous les outils sont réunis sur une page longue, avec un seul défilement ; aucun sommaire, onglet ou sous-navigation ne permet d’aller directement aux chants, catégories, règles, célébrations ou textes.
- Le tableau de bibliothèque contient plusieurs centaines d’entrées dans l’état importé ; aucun champ de recherche ou filtre admin n’est présent dans cette section.
- Les formulaires ont plusieurs champs sur une même grille, puis une grande liste ; la hiérarchie entre opérations fréquentes et opérations de paramétrage est faible.
- Les opérations de modification de catégories et de célébrations reposent sur des fenêtres natives `prompt`, et les confirmations de désactivation/suppression sur `confirm`.
- Le statut publié/brouillon est visible dans les tableaux, mais les actions de publication sont mêlées aux actions de modification.
- La page peut donner une forte impression de densité, en particulier après authentification et lorsque les 251 fiches importées sont listées.
- Le formulaire admin « Ajouter un chant » demande un PDF ; le texte d’aide indique qu’il est requis à la création mais facultatif lorsqu’on modifie une fiche existante.
- Le bouton de sauvegarde est dans l’en-tête de la page admin, séparé du contenu de gestion des données sauvegardées.

### Incohérences graphiques et ergonomiques

- La page administrative rassemble des opérations de nature et de risque très différents dans une succession de cartes, tableaux et formulaires.
- La grille initiale mélange gestion des comptes, création de chants et création de catégories ; les sections suivantes sont en pleine largeur.
- Les boutons destructifs/états, les actions secondaires et la publication utilisent des styles génériques sans langage visuel spécifique aux opérations administratives.
- Les fenêtres natives `prompt` et `confirm` ont une apparence qui dépend du navigateur et diffère des cartes, boutons et toasts de l’application.
- La confirmation de désactivation d’un chant/catégorie est présente, tandis que les actions de publication/retrait de règles et célébrations sont directes ; le niveau de confirmation n’est pas uniforme.

### Interactions disponibles

- Connexion, déconnexion, modification du mot de passe, téléchargement d’une sauvegarde.
- Création et modification de chant, chargement de PDF, saisie des paroles et du lien audio, activation/désactivation.
- Création, renommage, activation/désactivation de catégorie bonus.
- Création de célébration en brouillon, édition de son titre/notes, validation/publication ou retrait.
- Création/modification de règle, choix de portée, statut, cible et dates de validité, publication/désactivation.
- Modification et sauvegarde des textes du guide et de la page pédagogique.
- Messages de succès ou d’erreur par toast ; certaines actions font défiler jusqu’au formulaire d’édition.

## 10. Éléments transversaux et états

Les éléments visibles qui ne constituent pas une page distincte sont les erreurs d’API rendues dans une alerte, les états vides des listes, les avis de calendrier/incertitude, le conflit de révision et les confirmations natives du navigateur. Les états de chargement apparaissent ponctuellement dans le récapitulatif (« Chargement… ») ; il n’existe pas de système de chargement uniforme dans le style inspecté.

Le code prévoit des libellés de formulaire et un nom accessible pour le menu hamburger, ainsi qu’une région `aria-live` pour les toasts. Les lignes de chant, états de règle et informations de temps ne sont pas accompagnés partout d’icônes et de libellés dédiés. L’interface repose principalement sur les commandes natives HTML.

## 11. Écarts visuels observés par rapport à la direction définie

| Thème | Interface actuelle | Direction prévue dans `DESIGN_SPEC.md` / maquette |
|---|---|---|
| Identité | Barre verte, fond de page blanc, marque textuelle | Bleu marine dominant, fond crème, signature illustrée SGDF/nature |
| Navigation | Barre horizontale à six liens ; hamburger uniquement sur petit écran | Barre latérale rétractable, état conservé, panneau latéral sur téléphone |
| Accueil | La route racine ouvre directement la préparation | Écran d’accueil envisagé avec accès principal et raccourcis |
| Préparation | Cartes de toutes les catégories et longues listes ouvertes ; boutons d’action en haut | Catégories compactes repliables, actions/récapitulatif en bas |
| Bibliothèque | Résultats en cartes et bouton « Voir la partition » | Résultats exclusivement en lignes, nombre visible, titre/ressources directs |
| Ressources chant | Accès séparé par fiche complète, sauf les liens dans la fiche | Accès directs à audio, PDF et paroles depuis la sélection, le catalogue et le récapitulatif |
| Fiche | Vue rendue dans la bibliothèque, sans temps associés visibles | Fiche avec métadonnées/temps et ressources clairement accessibles |
| Admin | Page longue avec formulaires et tableaux en succession | Cohérence générale et navigation à arbitrer ; l’admin doit rester clairement séparée |
| Typographie et icônes | Système par défaut, peu d’icônes | Typographie chaleureuse et pictogrammes cohérents/accessibles |
| Couleurs liturgiques | Pas de badges de temps rendus par les listes | Puces colorées accompagnées du libellé, uniquement pour des associations réelles |

Cette comparaison décrit l’état présent et les écarts ; elle ne décide pas quels changements doivent être retenus.

## 12. Pages et éléments nécessitant une décision du commanditaire

Aucune suppression ou modification n’est décidée dans cet audit. Les points ci-dessous sont les arbitrages à effectuer avant les maquettes détaillées.

1. **Accueil et entrée de l’application** — La route racine ouvre actuellement « Préparer une messe ». Faut-il conserver cette entrée directe ou créer un accueil distinct avec raccourcis comme dans la spécification visuelle ?
2. **Navigation globale** — Confirmer la barre latérale rétractable et son état mémorisé ; confirmer si l’administration conserve un lien dans la navigation principale ou doit être séparée.
3. **Sélecteur de célébration exceptionnelle** — La spécification visuelle demande son retrait de la préparation, tandis que la fonction actuelle permet de choisir une célébration validée. Où l’utilisateur devra-t-il retrouver cette fonction si le sélecteur disparaît de cette page ?
4. **Texte d’incertitude/calendrier** — Confirmer le niveau de détail à garder visible au moment de choisir une date, notamment la note sur les calendriers diocésains et locaux.
5. **Lien AELF** — La spécification prévoit un lien vers les textes du jour, absent de l’interface actuelle. Confirmer sa présence dans le panneau de contexte et les cas où le calendrier ne détermine pas de texte exact.
6. **Présentation des catégories de préparation** — Confirmer si les listes deviennent des accordéons/menu déroulants, leur état initial (replié ou ouvert), et la manière de représenter les catégories incompatibles ou vides.
7. **Récapitulatif et actions** — Confirmer le placement des boutons « Enregistrer » et « Exporter » après la sélection, et la présentation des catégories obligatoires manquantes sans masquer l’enregistrement intermédiaire.
8. **Ressources rapides** — Confirmer la manière de représenter audio, partition et paroles quand une ou plusieurs ressources manquent. Cette décision concerne les lignes de chants, les résultats bibliothèque et le récapitulatif.
9. **Temps liturgiques affichés** — Les temps ne sont pas rendus dans les listes et les données de la bibliothèque n’ont pas été constatées ici comme possédant ces associations. Décider si l’absence de données doit être visible, et ne pas afficher d’association inférée.
10. **Bibliothèque** — Confirmer le format en lignes, l’affichage du nombre de résultats, et si le titre devient le lien principal de fiche alors que l’accès rapide à la partition/audio reste direct.
11. **Fiche de chant** — Confirmer la composition de la fiche et les accès directs à ses ressources ; décider si l’état de recherche/filtre doit être conservé lors du retour au catalogue.
12. **Préparations enregistrées** — Confirmer le maintien de la notice sur le partage public, les onglets « En cours / Précédentes », et la place des actions « Ouvrir / Copier / Supprimer » sur petit écran.
13. **Guide et pédagogie** — Décider comment différencier visuellement règles appliquées et contenu pédagogique, et comment présenter les quatre cartes statiques de temps liturgiques par rapport au texte éditorial modifiable.
14. **Administration** — Décider si la longue page est conservée ou si ses sections sont organisées par sous-navigation ; confirmer quels formulaires/tableaux doivent être immédiatement visibles et comment parcourir les 251 chants.
15. **Identité visuelle** — Valider l’équilibre marine/crème/accents, l’usage d’illustrations SGDF/nature, la typographie, les pictogrammes et leur fonction (sémantique ou décorative).
16. **Confirmations et retours d’action** — Décider quelles confirmations natives doivent devenir des dialogues intégrés, et si le toast seul suffit pour les messages d’erreur et de succès.
17. **Responsive et tactile** — Confirmer le comportement téléphone/tablette pour navigation, longues listes, tableau des préparations, glisser-déposer et actions de ressources.

## Fichiers examinés

- `DESIGN_SPEC.md`
- `Cahier_des_charges.md` (nom réel du cahier fonctionnel)
- `PROJECT_STATUS.md`
- `ARCHITECTURE.md`
- `design/references/maquette-reference.jpeg`
- `public/index.html`
- `public/styles.css`
- `public/app.js`
 