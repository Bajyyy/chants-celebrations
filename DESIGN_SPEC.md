# DESIGN_SPEC.md
## Cahier des charges visuel — Chants & Célébrations

**Version :** 1.0  
**Date :** 26 novembre 2026  
**Statut :** Direction graphique définie — maquettes détaillées à réaliser

---

# 1. Objectif général

Refondre intégralement l'interface de l'application **Chants & Célébrations**, sans reconstruire ses fonctionnalités existantes.

L'application doit donner l'impression d'un véritable logiciel abouti, moderne et agréable à utiliser, et non d'une première ébauche.

La direction graphique doit s'inspirer de la maquette de référence fournie par l'utilisateur et de l'univers visuel des Scouts et Guides de France (SGDF).

L'interface doit être :
- Colorée et accueillante.
- Aérée et épurée.
- Moderne, intuitive et cohérente.
- Facile à utiliser sur ordinateur, tablette et téléphone.
- Accessible aux utilisateurs peu familiers des outils informatiques.

L'identité visuelle doit évoquer le scoutisme, la nature, la convivialité et la célébration, sans devenir enfantine ou excessivement institutionnelle.

# 2. Identité graphique

## 2.1. Direction artistique

La maquette fournie constitue la référence graphique principale.

L'identité repose sur :
- Une dominante bleu marine.
- Des arrière-plans crème et blanc cassé.
- Des couleurs secondaires vives utilisées avec mesure.
- Des pictogrammes simples et reconnaissables.
- Des formes légèrement arrondies.
- Des cartes aérées et des séparations discrètes.
- Une utilisation ponctuelle d'illustrations évoquant la nature, les montagnes et le scoutisme.

## 2.2. Palette de couleurs proposée

| Usage | Couleur | Code |
|---|---|---|
| Couleur principale | Bleu marine | #073D68 |
| Fond chaleureux | Crème | #F8F2E9 |
| Accent vert | Vert | #45A66B |
| Accent orange | Orange | #E97943 |
| Accent violet | Violet | #8B61C9 |
| Fond secondaire | Blanc cassé | À définir |
| Texte principal | Bleu très foncé | À définir |

Cette palette constitue une base de travail. Elle devra être harmonisée et vérifiée pour garantir les contrastes et la lisibilité.

Les couleurs secondaires doivent avoir une fonction identifiable et ne pas être utilisées uniquement à des fins décoratives.

## 2.3. Typographie

Choisir une typographie moderne, lisible et chaleureuse.

Prévoir une hiérarchie cohérente entre :
- Titres de pages.
- Titres de sections.
- Titres des chants.
- Informations secondaires.
- Boutons et actions.
- Textes explicatifs.

Éviter les tailles trop petites et les textes trop condensés.

## 2.4. Composants visuels

Prévoir un système graphique cohérent pour :
- Boutons principaux et secondaires.
- Menus déroulants.
- Cartes.
- Champs de recherche.
- Filtres.
- Badges et indicateurs.
- Fenêtres modales.
- Messages de confirmation et d'erreur.
- États de chargement et listes vides.

Les interactions doivent être visibles : survol, sélection, désactivation, ouverture et fermeture.

# 3. Navigation générale

## 3.1. Barre latérale

Mettre en place une barre latérale située à gauche de l'écran.

Elle doit être rétractable et proposer deux états.

**État déplié :**
- Icône de chaque rubrique.
- Intitulé de chaque rubrique à côté de son icône.
- Identification claire de la rubrique active.
- Sous-menus déroulants lorsque cela est pertinent.

**État rétracté :**
- Conservation des icônes.
- Masquage des intitulés.
- Infobulle au survol des icônes.
- Identification claire de la rubrique active.

Un bouton permet de déplier ou rétracter la barre.

L'état de la barre doit être conservé pendant la navigation.

Sur téléphone, la navigation devient un panneau latéral qui s'ouvre et se ferme sans occuper en permanence l'espace de la page.

## 3.2. Rubriques

Les rubriques existantes doivent être conservées et organisées de façon cohérente avec le cahier des charges fonctionnel.

La navigation ne doit pas multiplier inutilement les pages ou les niveaux de menus.

Les rubriques administratives doivent rester clairement séparées des fonctions destinées aux utilisateurs.

# 4. Page d'accueil

## 4.1. Fonction principale

L'utilisateur doit pouvoir accéder directement à la préparation d'une messe.

La page d'accueil doit privilégier cette action plutôt qu'un tableau de bord rempli de statistiques.

## 4.2. Contenu

Prévoir :
- Un accès principal très visible à « Préparer une messe ».
- Un accès à la bibliothèque de chants.
- Un accès aux préparations enregistrées.
- Les dernières préparations, si cela apporte une réelle utilité.
- Une présentation visuelle accueillante et cohérente avec l'identité SGDF.

L'accueil ne doit pas multiplier les informations secondaires.

# 5. Page « Préparer une messe »

Cette page doit être particulièrement soignée : elle constitue le parcours principal de l'application.

## 5.1. Sélection de la date

Simplifier la zone de sélection de la date.

Supprimer de l'interface :
- La partie « Célébration particulière validée (facultative) ».
- Le menu déroulant permettant de sélectionner le calendrier général.
- Le texte expliquant que le calendrier calcule les saisons et les principales célébrations du calendrier général français et que les calendriers diocésains et locaux doivent être ajoutés puis validés par l'administrateur.

Conserver le fonctionnement interne nécessaire au calcul liturgique et à la gestion des célébrations particulières.

L'utilisateur doit simplement sélectionner la date de la célébration et obtenir automatiquement les informations liturgiques correspondantes.

## 5.2. Encadré du temps liturgique

Afficher un encadré clair et visuellement distinct indiquant :
- Le temps liturgique.
- Une courte explication ou présentation.
- Les indications importantes concernant la célébration.

Ajouter un lien vers les textes liturgiques correspondants sur le site officiel de l'AELF.

Le lien doit pointer vers les textes du jour correspondant exactement à la date sélectionnée précédemment.

Il ne doit pas simplement renvoyer vers la page d'accueil de l'AELF.

Le lien doit être vérifié pour les différentes dates et types de célébrations pris en charge.

## 5.3. Sélection des chants par catégorie

Les catégories de chants doivent être présentées sous forme de menus déroulants.

Exemples :
- Chant d'entrée.
- Kyrie.
- Gloria.
- Psaume.
- Alleluia.
- Prière universelle.
- Offertoire.
- Sanctus.
- Anamnèse.
- Agneau de Dieu.
- Communion.
- Chant d'envoi.

Les catégories supplémentaires prévues par le cahier des charges doivent également être conservées.

### Fonctionnement attendu

1. Chaque catégorie apparaît sous la forme d'une ligne ou d'un encadré compact.
2. L'utilisateur ouvre la catégorie en cliquant dessus.
3. La liste des chants disponibles pour cette catégorie apparaît.
4. Les chants sont présentés de façon lisible, avec leurs ressources accessibles.
5. L'utilisateur sélectionne un chant.
6. Le menu se referme.
7. Le chant sélectionné apparaît sous le titre de sa catégorie, dans une présentation plus discrète.
8. L'utilisateur peut modifier ou supprimer sa sélection.

Chaque catégorie doit avoir un état visuel distinct :
- Non renseignée.
- Sélectionnée.
- Incompatible avec le temps liturgique.
- Éventuellement indisponible.

Les catégories incompatibles doivent conserver les indications explicatives prévues par le cahier des charges.

La présentation doit permettre de parcourir rapidement l'ensemble des catégories sans afficher simultanément toutes les listes de chants.

## 5.4. Ressources associées aux chants

Adopter une solution hybride.

Chaque chant doit disposer de trois accès directs :
- Audio.
- Partition PDF.
- Paroles.

Ces ressources doivent être représentées par des icônes reconnaissables, accompagnées si nécessaire d'infobulles ou de libellés accessibles.

Le titre du chant doit également être cliquable et ouvrir une fiche complète regroupant les trois ressources.

Les ressources doivent être accessibles directement depuis :
- La liste de sélection pendant la préparation.
- La bibliothèque.
- Le récapitulatif final.

L'utilisateur ne doit pas être obligé d'ouvrir une fiche complète pour simplement écouter un chant ou consulter sa partition.

La fiche complète reste néanmoins disponible pour consulter toutes les informations réunies au même endroit.

## 5.5. Enregistrement et export

Déplacer les actions principales « Enregistrer » et « Télécharger le ZIP » en bas de la page, après la sélection des chants.

Prévoir un encadré final récapitulant l'état de la préparation et présentant les actions disponibles.

Les boutons doivent respecter les règles fonctionnelles existantes concernant :
- Les catégories obligatoires.
- Les catégories facultatives.
- Les avertissements en cas de catégorie manquante.
- Les conditions d'export.

Ne pas supprimer les possibilités d'enregistrement intermédiaire prévues par l'application.

# 6. Bibliothèque de chants

## 6.1. Présentation générale

Adopter exclusivement une présentation en lignes.

Ne pas proposer de bascule entre affichage en lignes et affichage en cartes.

La bibliothèque peut contenir un grand nombre de chants : la présentation en lignes doit faciliter la lecture, la comparaison et la recherche.

## 6.2. Organisation d'une ligne

Chaque chant doit présenter :
- Son titre.
- Sa catégorie.
- Ses temps liturgiques compatibles.
- Ses accès directs à l'audio, à la partition et aux paroles.

Le titre doit permettre d'ouvrir la fiche complète du chant.

Les lignes doivent être aérées, avec une séparation visuelle discrète.

## 6.3. Indicateurs des temps liturgiques

Ajouter de petites puces colorées accompagnées du nom du ou des temps liturgiques auxquels le chant est associé.

Un chant peut être associé à plusieurs temps.

Exemple fictif :
- Allez, pars : Temps ordinaire et Avent.

Les couleurs doivent être cohérentes dans toute l'application.

Proposition initiale :
- Avent : violet.
- Noël : jaune ou doré.
- Carême : violet foncé.
- Pâques : jaune.
- Temps ordinaire : vert.

Les couleurs définitives seront harmonisées dans la charte graphique.

Les libellés doivent toujours accompagner les couleurs afin que l'information ne repose pas uniquement sur leur perception.

Ne pas inventer d'associations liturgiques : afficher uniquement les associations réellement enregistrées dans les données.

## 6.4. Recherche et filtres

Conserver les fonctionnalités de recherche et de filtrage existantes.

Les rendre plus visibles et plus agréables à utiliser :
- Barre de recherche facilement identifiable.
- Filtres accessibles dans une zone claire.
- Résultats présentés sous forme de lignes.
- Nombre de résultats visible.
- États vides explicites.

# 7. Fiche complète d'un chant

La fiche complète doit regrouper les informations et les ressources d'un chant.

Prévoir :
- Titre du chant.
- Catégorie.
- Temps liturgiques associés.
- Auteur et compositeur, lorsque disponibles.
- Paroles, lorsqu'elles existent.
- Partition PDF.
- Audio ou lien externe.

Les trois ressources doivent être faciles à consulter.

La fiche doit être accessible depuis le titre du chant, que celui-ci soit affiché dans la bibliothèque, dans une préparation ou dans un récapitulatif.

Ne pas imposer cette page pour les consultations rapides : les icônes d'accès direct doivent rester disponibles.

# 8. Récapitulatif de préparation

Le récapitulatif doit conserver une présentation claire des chants sélectionnés, classés par catégorie.

Prévoir :
- Le titre de chaque chant.
- Les possibilités de réorganisation et de suppression prévues par le cahier des charges.
- Un accès direct à l'audio.
- Un accès direct à la partition.
- Un accès direct aux paroles.
- L'ouverture de la fiche complète en cliquant sur le titre.

La consultation des ressources ne doit pas obliger l'utilisateur à retourner dans la bibliothèque.

# 9. Responsive design

L'application doit être agréable à utiliser sur :
- Ordinateur.
- Tablette.
- Téléphone.

Sur ordinateur :
- Barre latérale rétractable.
- Espace de travail généreux.
- Contenus organisés et aérés.

Sur tablette :
- Adaptation de la largeur des contenus.
- Barre latérale rétractable.

Sur téléphone :
- Navigation latérale sous forme de panneau.
- Boutons suffisamment grands.
- Listes lisibles.
- Menus déroulants adaptés au tactile.
- Ressources facilement accessibles.

# 10. Principes d'ergonomie

Appliquer les règles suivantes à toutes les pages :

- Éviter les informations redondantes.
- Éviter les paragraphes explicatifs trop longs.
- Privilégier les informations essentielles.
- Regrouper les actions secondaires dans des menus lorsque cela simplifie l'interface.
- Maintenir une cohérence entre les différentes pages.
- Utiliser des icônes compréhensibles.
- Prévoir des libellés accessibles.
- Donner un retour visuel immédiat après chaque interaction.
- Éviter les fenêtres de confirmation inutiles.
- Ne pas multiplier les clics pour les opérations courantes.

# 11. Contraintes de développement

La refonte doit s'appliquer à l'application existante.

Elle ne doit pas conduire à une reconstruction complète du projet.

Conserver :
- Le fonctionnement de la bibliothèque.
- Les données des chants.
- Les ressources audio et PDF.
- Le fonctionnement des préparations enregistrées.
- Les règles liturgiques.
- Les fonctions administratives.
- Les exports ZIP.
- La sécurité et l'authentification administrateur.
- Les mécanismes de sauvegarde.

Ne pas supprimer une fonctionnalité métier simplement parce qu'elle est peu visible ou peu esthétique.

Toute suppression doit concerner uniquement les éléments d'interface explicitement identifiés ou validés.

Ne pas modifier la structure des données, les API ou les règles métier sans nécessité démontrée.

Conserver la compatibilité avec :
- Le lancement local sous Windows 11 via Docker Compose.
- Le déploiement futur sur le NAS QNAP TS-464 via Docker Compose.

# 12. Plan de réalisation

La refonte doit suivre cet ordre :

**Phase 1 — Audit visuel**
- Examiner toutes les pages existantes.
- Inventorier les éléments visibles.
- Identifier les éléments redondants, inutiles ou mal placés.
- Ne modifier aucun code pendant cet audit.

**Phase 2 — Système graphique**
- Finaliser les couleurs.
- Choisir les typographies.
- Définir les boutons, cartes, menus et icônes.
- Définir les états interactifs.
- Définir la barre latérale.

**Phase 3 — Maquettes**
- Maquette de l'accueil.
- Maquette de la bibliothèque.
- Maquette de la préparation d'une messe.
- Maquette d'une fiche chant.
- Maquette des états interactifs importants.

**Phase 4 — Refonte**
- Appliquer la nouvelle charte.
- Refaire la navigation.
- Adapter les pages.
- Implémenter les interactions visuelles prévues.
- Conserver le fonctionnement métier.

**Phase 5 — Validation**
- Tester toutes les pages.
- Tester les interactions.
- Vérifier les affichages sur différentes tailles d'écran.
- Tester les ressources audio, PDF et paroles.
- Tester l'enregistrement et les exports.
- Vérifier que les données existantes sont intactes.
- Vérifier le lancement Docker sous Windows.

# 13. Points restant à examiner

Les éléments suivants ne sont pas encore définitivement arbitrés :

- Inventaire précis des éléments inutiles ou redondants dans chaque page.
- Contenu exact de la barre latérale et organisation des éventuels sous-menus.
- Présentation définitive des fiches chants.
- Typographies définitives.
- Illustrations et éléments décoratifs.
- Maquettes détaillées des différents écrans.

Ces points devront être examinés avant la refonte.

---

**Règle fondamentale :** la priorité est de rendre l'application plus belle, plus claire et plus agréable à utiliser, sans perdre les fonctionnalités déjà développées ni compromettre les données et les règles métier.