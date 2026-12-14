# DESIGN_SPEC.md
## Cahier des charges visuel — Chants & Célébrations

**Version :** 1.1
**Date :** 26 novembre 2026  
**Statut :** Décisions définitives de refonte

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

La route principale ouvre directement « Préparer une messe ». Aucun tableau de bord,
statistique ou écran d'accueil intermédiaire n'est ajouté. La bibliothèque et les autres
rubriques restent accessibles par la barre latérale.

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

Le format vérifié est `https://www.aelf.org/YYYY-MM-DD/france/messe`. Il a été ouvert
et contrôlé sur les dates des 3 janvier, 29 novembre et 25 décembre 2026. La date
choisie est intégrée telle quelle ; le lien ne prétend pas résoudre un propre diocésain
ou une célébration locale.

Lorsque le moteur ne peut pas garantir le contexte, la page conserve un indicateur
concis « Contexte liturgique à confirmer ». Le long paragraphe sur les calendriers
diocésains et locaux n'est pas affiché; l'incertitude et ses causes structurées restent
conservées côté métier.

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

Les incompatibilités sont regroupées par catégorie dans le contexte liturgique. Le message est bref et dépend de la célébration ou du temps réellement déterminé (par exemple « Gloria écarté pendant l’Avent »). Ne pas afficher les titres de tous les chants incompatibles ni répéter leur motif. Les détails d’une règle précise peuvent rester dans sa catégorie lorsqu’ils sont utiles, sans reprendre la longue phrase sur les fêtes et les célébrations propres.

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
Si aucune association vérifiée n'est disponible, afficher explicitement « Association
liturgique non renseignée » plutôt que d'inférer une saison à partir du titre ou de la
catégorie du chant.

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

# 13. Décisions définitives de la refonte v1.1

Les décisions suivantes sont arrêtées et priment sur les propositions antérieures :

- **Navigation :** barre latérale gauche rétractable sur ordinateur et tablette,
  panneau latéral sur téléphone. L'état replié/déplié est mémorisé. L'administration
  est visuellement séparée des rubriques publiques.
- **Identité :** bleu marine dominant, fond crème, accents vert, orange, violet et
  jaune, typographie système lisible, pictogrammes cohérents et accessibles.
- **Préparation :** l'accueil mène directement au parcours ; le sélecteur de
  célébration particulière, le sélecteur de calendrier et son paragraphe explicatif
  disparaissent de l'interface, sans retirer le moteur ni l'administration des
  célébrations. Les catégories sont repliées initialement. Le résumé et les actions
  d'enregistrement/export se trouvent après la sélection.
- **Ressources :** audio, PDF et paroles ont un accès direct depuis la préparation,
  la bibliothèque et le récapitulatif. Une ressource absente est explicitement
  indisponible et n'est jamais présentée comme accessible. Le titre reste le lien
  vers la fiche complète.
- **Bibliothèque :** lignes exclusivement, recherche, filtres, nombre de résultats,
  temps liturgiques affichés seulement à partir des métadonnées effectivement
  renseignées et vérifiées. Aucune association ne sera déduite des titres.
- **Administration :** sous-navigation limitée à Bibliothèque de chants, Catégories,
  Règles liturgiques et Sécurité et sauvegardes ; les onglets Célébrations et
  Contenus éditoriaux sont retirés sans supprimer les fonctions restantes. Une
  recherche filtre les chants administrables.
- **Autres pages :** préparations sauvegardées, guide, page pédagogique, fiche chant
  et connexion admin utilisent les mêmes composants et règles responsive.
- **Données et métier :** pas d'import, suppression, fusion ou migration de données
  pour cette refonte ; les API, règles liturgiques, sessions et contrôles de sécurité
  sont conservés.

Les éléments de la maquette qui montreraient des chants, nombres ou associations
liturgiques sont illustratifs et ne constituent pas des données à reproduire.

## 14. Notes de mise en œuvre et validation de la refonte

- Les actions Audio, Partition PDF et Paroles sont partagées entre préparation,
  bibliothèque, fiche chant et récapitulatif. Une ressource indisponible est un état
  non cliquable accompagné d'un libellé explicite.
- Le lien AELF emploie la date complète sélectionnée; il n'est pas fabriqué pour une
  date invalide ou partielle.
- Les largeurs 277, 320, 375, 768 et 1280 px ont été contrôlées dans le navigateur
  intégré sans débordement horizontal constaté.
- La sélection, le retrait, la modification, l'enregistrement, la réouverture,
  l'export, le partage et les sections d'administration ont été essayés sur des
  copies temporaires. Aucun import ni écriture de refonte n'a touché les données de
  production.
- La disponibilité de paroles et la lecture YouTube dépendent des ressources
  présentes et des services externes; la notice d'absence reste visible quand aucune
  parole n'est fournie. Le déploiement Docker/QNAP n'a pas été exécuté faute d'accès
  à Docker et au NAS.
- Le contrôle final a corrigé l’étirement vertical des pages, compacté la connexion
  administrateur et structuré les préparations en lignes avec leur date et dernière
  modification. Les changements de page ramènent l’affichage en haut.
- Une instance locale isolée et une copie des données ont servi à revoir préparation,
  bibliothèque, préparations, guide, pédagogie et administration. Les largeurs 320,
  375, 768, 1024 et 1366 px n’ont pas de débordement horizontal; les onglets, la
  sélection d’un chant, les catégories omises et un aperçu PDF ont été vérifiés sans
  écriture sur la base de production.

## 15. Ajustements fonctionnels complémentaires

- Dans la préparation et la bibliothèque, les groupes sont libellés « Requis » et
  « Facultatif »; l'interface ne qualifie plus les chants de « bonus » ni les
  catégories d'« obligatoires ».
- La bibliothèque et la sélection peuvent afficher un chant sans partition. Les
  ressources absentes restent explicitement désactivées; une partition absente ou
  illisible bloque l'export avec une erreur précise.
- Les PDF, paroles et lecteurs audio sont consultables dans une fenêtre modale
  intégrée. Les liens externes de repli ne sont présentés que si l'intégration ou la
  lecture directe n'est pas possible.
- Les catégories « Prière scoute » et « Promesse scoute » sont réunies en « Chants
  scouts ». Une migration versionnée réaffecte les chants, règles et références des
  préparations sans fusionner les fiches.
- Les marqueurs de saison explicitement reconnus sont convertis en associations
  persistantes; le marqueur brut est conservé dans les métadonnées source. Un marqueur
  non reconnu ne crée aucune association.
- Les recommandations libres et les règles locales nécessitent une validation
  pastorale avant publication. Le guide liturgique reste informatif et n'alimente pas
  le moteur de sélection.

---

**Règle fondamentale :** la priorité est de rendre l'application plus belle, plus claire et plus agréable à utiliser, sans perdre les fonctionnalités déjà développées ni compromettre les données et les règles métier.