# Cahier des charges final — Préparation des chants liturgiques

**Projet :** application web de préparation des chants de célébration pour un groupe Scouts et Guides de France (SGDF)  
**Version :** 1.0 — 25 novembre 2026  
**Statut :** décisions fonctionnelles arrêtées ; choix techniques laissés à la responsabilité de la réalisation.  
**Document maître :** remplace et clôt le cahier des charges maître v0.3 du 24 novembre 2026.

---

## 1. Objet, objectifs et périmètre

L’application est un site web permettant de consulter la bibliothèque de chants, de préparer une messe à partir d’une date, de sauvegarder et partager cette préparation, puis d’exporter un dossier ZIP destiné aux personnes qui réalisent la feuille de chants.

Objectifs :
- remplacer le fichier Excel comme outil quotidien et intégrer son contenu une seule fois au lancement ;
- proposer une expérience simple, responsive et utilisable sans compte ;
- conserver les chants, partitions et paroles dans la base de données et les fichiers de l’application hébergés sur le NAS en production ;
- aider à appliquer les règles liturgiques validées, sans se substituer au discernement pastoral ni aux livres liturgiques ;
- permettre aux utilisateurs de sauvegarder et partager leurs préparations.

Hors périmètre : comptes individuels, profils personnels, favoris individuels, génération d’une feuille de chants mise en page, projection de paroles, reconnaissance liturgique par IA, import Excel après la migration initiale, dépendance à une API payante ou à un fournisseur cloud.

## 2. Accès, rôles et sécurité

### 2.1 Utilisateurs

- Le site est accessible depuis Internet sans compte, à toute personne disposant de l’adresse du site ou d’un lien partagé.
- Les utilisateurs peuvent consulter la bibliothèque, créer, enregistrer, ouvrir, modifier et exporter toute préparation enregistrée.
- Les préparations enregistrées sont communes à tous les utilisateurs ; il n’existe pas de propriétaire utilisateur ni de contrôle d’accès individuel.
- Une préparation peut être partagée par une URL directe qui l’ouvre dans le site.
- Toute personne ayant accès au site peut modifier ou supprimer une préparation. Le site doit avertir clairement que les préparations sont partagées et modifiables par tous.

### 2.2 Administrateur

- Un seul compte administrateur existe. Il est protégé par un mot de passe et une session sécurisée.
- Plusieurs personnes peuvent utiliser ce même compte ; aucune gestion de comptes individuels n’est prévue.
- L’administrateur possède tous les droits utilisateur et les droits de gestion : chants, fichiers, catégories, métadonnées, règles liturgiques, guide liturgique, import initial et opérations de maintenance prévues dans l’interface.
- La validation et la publication des règles liturgiques sont réservées à l’administrateur.
- Les actions d’administration sont contrôlées côté serveur. Le mot de passe est stocké sous forme de hash adapté, jamais en clair. Les sessions sont protégées, limitées dans le temps et invalidées à la déconnexion. Les tentatives de connexion sont limitées.

### 2.3 Sécurité de l’accès public

L’application est destinée à être accessible depuis Internet. HTTPS est obligatoire en production. Le serveur ne doit pas exposer directement la base de données, le système de fichiers, les ports internes ou les outils d’administration du NAS. Les entrées sont validées côté serveur, les fichiers sont servis par des routes contrôlées et les secrets ne sont jamais versionnés.

Le partage des préparations est volontairement public : aucun secret de partage ni permission par utilisateur ne sont requis. L’avertissement détaillé initialement prévu sur la page de préparation est retiré de l’interface ; les possibilités de consulter, modifier et supprimer les préparations communes restent inchangées.

## 3. Hébergement et fonctionnement

- Développement et tests initiaux : ordinateur personnel sous Windows 11.
- Production : NAS du groupe. L’application doit être pleinement fonctionnelle après son installation sur le NAS, sans intervention quotidienne ni accès direct de l’administrateur au système de fichiers du NAS.
- Une connexion Internet est obligatoire pour utiliser le site. Le fonctionnement en réseau local pendant une coupure Internet n’est pas exigé.
- Le déploiement doit être documenté et reproductible : installation, configuration, démarrage, arrêt, mise à jour, sauvegarde, restauration et diagnostic.
- L’application, la base et les fichiers persistants sont hébergés sur le NAS. Le choix du serveur web, du conteneur ou du service, de la base de données et des bibliothèques est laissé au développeur, sous réserve des exigences de sécurité, portabilité et sauvegarde.
- La solution doit être portable vers un autre NAS ou un ordinateur Linux sans réécriture fonctionnelle.

## 4. Navigation et pages

Navigation principale :
1. **Préparer une messe** — parcours de préparation et export ;
2. **Bibliothèque** — catalogue et recherche ;
3. **Préparations enregistrées** — préparations communes, en cours et précédentes ;
4. **Guide liturgique** — règles applicatives et repères validés ;
5. **Comment préparer une messe** — page pédagogique informative ;
6. **Administration** — accessible uniquement après connexion administrateur.

L’interface est responsive, utilisable au téléphone et à l’ordinateur, accessible au clavier, lisible et cohérente. L’identité visuelle et les choix graphiques sont confiés au développeur. Les états vides, erreurs, chargements et confirmations doivent être explicitement conçus.

## 5. Préparer une messe

### 5.1 Parcours

1. L’utilisateur ouvre le parcours et choisit une date.
2. Le site détermine le contexte liturgique à partir du calendrier : temps, dimanche ou fête, année liturgique et informations disponibles.
3. Le site présente un résumé bref du contexte et les catégories applicables.
4. L’utilisateur choisit un chant dans chaque catégorie obligatoire. Les catégories bonus sont proposées séparément et restent facultatives.
5. Il peut consulter la partition PDF dans le site et écouter le lien YouTube dans un lecteur intégré.
6. Le site affiche un récapitulatif ordonné. L’utilisateur peut déplacer les chants par glisser-déposer et supprimer n’importe quel chant.
7. Le site signale les catégories obligatoires laissées sans chant ou les chants obligatoires supprimés. Ces alertes n’empêchent pas l’export.
8. L’utilisateur peut enregistrer la préparation à toute étape. L’export ZIP est disponible depuis le récapitulatif lorsque les fichiers requis sont présents.

Le contexte liturgique est calculé à partir de la date et n’est pas modifiable manuellement par l’utilisateur. Toutes les dates proposées doivent être prises en charge par les données du calendrier. Si une donnée de calendrier indispensable manque ou est incertaine, le site l’indique clairement et ne présente pas un résultat inventé comme certain.

### 5.2 Catégories et ordre

Les catégories principales, dans cet ordre, sont :
1. Chant d’entrée
2. Kyrie
3. Gloria
4. Psaume
5. Alléluia
6. Prière universelle
7. Offertoire
8. Sanctus
9. Anamnèse
10. Agneau de Dieu
11. Communion
12. Envoi

Les catégories bonus, proposées après les catégories principales, sont :
- Credo chanté ;
- Action de grâce ;
- Notre Père chanté ;
- Promesse scoute ;
- Prière scoute ;
- Autres — catégories ajoutables par l’administrateur au fil des usages.

Toutes les catégories principales applicables au contexte sont obligatoires. Les catégories bonus sont facultatives. Si une catégorie n’a aucun chant dans la bibliothèque, afficher « Pas de chants disponibles » ; ne pas masquer silencieusement la catégorie. Les chants de chaque catégorie seront ajoutés à la base avant et pendant le déploiement.

Le chant d’entrée et le chant d’envoi utilisent le même répertoire. Si un chant est choisi à l’entrée, il apparaît grisé et marqué « Déjà sélectionné » lors du choix de l’envoi. Il reste visible mais ne peut pas être sélectionné une seconde fois dans cette préparation.

### 5.3 Règles de sélection et statuts

Trois statuts de règle sont utilisés :

| Statut | Comportement |
|---|---|
| Recommandé | Présentation normale ; peut être mis en avant. |
| Déconseillé | Chant grisé/atténué mais cliquable et sélectionnable ; motif affiché. Exemple : Gloria pendant l’Avent si la règle validée du contexte le déconseille. |
| Incompatible | La catégorie ou le chant concerné n’apparaît pas dans la sélection. Le récapitulatif pré-sélection affiche brièvement la règle et son motif. |

Les fêtes et célébrations exceptionnelles sont traitées selon leur propre formulaire, séparément du temps liturgique général auquel elles appartiennent. Une règle applicable au temps ne doit donc pas être appliquée mécaniquement à une fête ou célébration qui possède ses propres règles.

Les règles doivent être validées par l’administrateur avant activation. Le moteur applique les règles liturgiques officielles citées et validées dans le cahier. Les préférences locales et recommandations éditoriales ne doivent pas être présentées comme des normes officielles. Le statut « incompatible » est une règle explicitement validée, et non une conclusion déduite automatiquement d’un mot détecté.

### 5.4 Suppression et réordonnancement

- L’utilisateur peut supprimer n’importe quel chant dans le récapitulatif et réordonner les chants par blocs glissables.
- La suppression d’un chant d’une catégorie obligatoire déclenche une alerte au moment de l’export, sans blocage.
- La suppression d’un chant facultatif n’entraîne ni alerte ni blocage.
- Si l’utilisateur veut rétablir une catégorie supprimée, il revient à la sélection et choisit de nouveau un chant.
- L’ordre personnalisé est conservé dans la préparation enregistrée et utilisé dans l’export.
- Un seul chant par catégorie est sélectionnable dans une préparation, à l’exception du fait qu’entrée et envoi sont deux catégories distinctes mais sans réutilisation du même chant dans les deux.

## 6. Bibliothèque

- La bibliothèque est consultable sans compte et présente tous les chants, y compris ceux déconseillés ou incompatibles dans certains contextes. Les règles de sélection ne doivent pas supprimer un chant du catalogue.
- Recherche simultanée dans les titres, auteurs et compositeurs ; recherche insensible à la casse et aux accents.
- Les filtres sont combinables. Les résultats sont triés par pertinence.
- La recherche plein texte dans les paroles est hors périmètre de la première version et pourra être ajoutée ultérieurement.
- Chaque chant possède une partition PDF associée, visualisable directement dans le site. Il n’existe qu’une partition par chant.
- Un chant sans paroles reste affiché comme les autres ; ses paroles ne sont pas accessibles. Il ne doit pas exister de résultat de bibliothèque dépourvu de partition.
- Les liens YouTube sont lus dans un lecteur intégré, lorsque l’intégration est techniquement disponible et autorisée ; à défaut, proposer clairement l’ouverture du lien externe.

## 7. Préparations enregistrées et partage

- L’enregistrement est possible à toute étape, y compris avant que la sélection soit complète.
- Les préparations sont stockées côté serveur et visibles dans l’onglet commun **Préparations enregistrées**.
- Les préparations dont la date de messe est antérieure à la date du jour sont classées dans **Préparations précédentes**. Celles dont la date est égale ou postérieure au jour courant sont classées dans **Préparations en cours**.
- Le classement est calculé à l’affichage à partir de la date de messe et du jour courant, dans le fuseau horaire configuré pour le groupe. Une préparation change automatiquement de sous-onglet lorsque la date passe.
- Les préparations sont conservées indéfiniment, sauf suppression explicite par un utilisateur autorisé — dans cette version, tout utilisateur du site peut supprimer une préparation.
- Chaque préparation possède un identifiant stable et une URL directe partageable. Ouvrir le lien affiche la préparation correspondante.
- Tous les utilisateurs peuvent consulter et modifier toutes les préparations. L’interface doit avertir avant l’écrasement d’une modification concurrente si une détection de conflit est mise en place ; le développeur choisit une stratégie simple et fiable pour éviter les pertes silencieuses.
- Plusieurs utilisateurs peuvent être présents simultanément. Le système doit rester cohérent même si les modifications simultanées sont peu probables.

## 8. Export ZIP

- Aucun PDF récapitulatif n’est généré.
- Le seul export est un fichier ZIP généré à la demande et téléchargé lorsque l’utilisateur clique sur **Exporter**.
- Le ZIP contient les partitions PDF des chants sélectionnés, dans l’ordre du récapitulatif, avec une numérotation continue et des noms de fichiers explicites.
- Le ZIP contient un document DOCX modifiable et un fichier TXT de paroles, avec les paroles disponibles dans l’ordre de sélection et le titre/la catégorie de chaque chant. Le cahier ne prescrit pas de mise en page de feuille de chants finalisée.
- Si les paroles d’un chant sont absentes, la feuille de paroles indique à côté du chant : **« Paroles inexistantes »**.
- L’export est impossible si un fichier requis manque ou est illisible. Le site indique précisément le ou les fichiers concernés et permet de revenir à la préparation.
- Une catégorie obligatoire sans chant sélectionné ne bloque pas l’export : elle produit une alerte distincte des erreurs de fichiers.
- Les fichiers d’export sont générés à la demande et téléchargés immédiatement. Le site ne conserve pas d’archives d’exports générés.

## 9. Guide liturgique et page pédagogique

### 9.1 Guide liturgique

Le guide liturgique présente les règles réellement utilisées par le moteur de sélection. Il est modifiable uniquement par l’administrateur et alimenté progressivement par les règles de l’application et les ajouts de l’administrateur.

Les règles officielles et les règles locales sont affichées dans le même espace, avec une distinction explicite de leur nature afin de ne pas présenter une préférence locale comme une norme officielle. Aucune bibliographie ou source n’est exigée dans l’interface du guide ; les références internes utiles à la validation peuvent être conservées dans les données d’administration.

### 9.2 Page « Comment préparer une messe »

Cette page est informative et pédagogique. Elle explique le déroulement général d’une messe, la fonction de chaque chant, les raisons pour lesquelles certaines catégories peuvent être absentes à certains temps ou fêtes, et présente les temps liturgiques. Une ébauche initiale est à rédiger puis à faire évoluer par les administrateurs.

Cette page ne modifie pas les règles du moteur et n’a aucun effet fonctionnel sur la sélection. Elle doit être clairement présentée comme un contenu explicatif, distinct du guide des règles appliquées.

La page fournie par l’utilisateur, [« Préparer une célébration » de Pierre-Arnaud Destremau](https://www.pierrearnauddestremau.com/preparer-une-messe), sert uniquement de référence d’inspiration pour l’organisation et la pédagogie ; le contenu et l’interface du présent projet restent propres au groupe.

## 10. Administration et données des chants

L’administration permet de créer, consulter, modifier et désactiver/supprimer les chants, gérer leurs catégories, métadonnées, partitions, paroles, liens YouTube, règles et contenus du guide. Les validations sont côté serveur et les erreurs sont explicites.

Chaque chant comprend au minimum : titre, auteur, compositeur, catégorie, partition PDF unique, paroles (présentes ou absentes), lien YouTube éventuel, métadonnées liturgiques nécessaires, statut de validation et dates de création/modification. Les fichiers sont stockés dans un emplacement contrôlé et référencés par identifiant, jamais par un chemin fourni librement par le navigateur.

L’administrateur peut ajouter des catégories bonus. Toute modification d’une catégorie utilisée dans une préparation existante doit préserver l’intégrité des préparations sauvegardées et afficher un avertissement lorsque nécessaire.

## 11. Migration initiale depuis Excel

Le fichier Excel existant est importé une seule fois avant la mise en service. Après cette migration, aucun import Excel n’est prévu dans l’interface ou le fonctionnement normal.

Le développeur prend en charge l’analyse, la transformation, la correction des erreurs, la déduplication et l’indexation des données. La migration doit être contrôlée avant validation : aucun enregistrement ne peut être écarté ou fusionné silencieusement. Les anomalies non résolues sont consignées dans un rapport de migration. Les fichiers PDF associés sont intégrés au stockage de l’application et reliés aux bons chants.

## 12. Calendrier et règles liturgiques

- Le contexte est déterminé par la date et un calendrier liturgique fiable couvrant les années nécessaires au fonctionnement du site.
- Le moteur doit distinguer les temps, dimanches, solennités, fêtes et célébrations particulières. Les célébrations exceptionnelles sont traitées selon leurs propres règles.
- Les règles sont validées par l’administrateur avant publication. Les données inconnues ou non validées ne peuvent pas entraîner une exclusion automatique.
- Les règles et exceptions déjà décrites dans le référentiel initial constituent une base de travail à vérifier et valider avant activation ; elles ne deviennent pas automatiquement des règles finales du seul fait de leur présence dans l’ancien document.
- Si le calendrier ou une règle ne permet pas de conclure avec fiabilité, l’application signale l’incertitude plutôt que d’inventer un contexte ou de masquer une catégorie sans fondement validé.

## 13. Architecture et exigences techniques

Les choix de langages, frameworks, base de données, bibliothèques et modes de déploiement sont laissés au développeur autonome. La solution retenue doit satisfaire les exigences suivantes :

- architecture client/serveur ; le navigateur ne se connecte jamais directement à la base ni au système de fichiers ;
- base de données relationnelle ou solution équivalente fiable, migrations versionnées et intégrité référentielle ;
- stockage durable des partitions et autres fichiers sur le NAS ;
- génération ZIP côté serveur avec validation des fichiers ;
- authentification administrateur sécurisée ;
- protection des routes d’administration et contrôle d’accès côté serveur ;
- gestion fiable des modifications concurrentes et prévention des écrasements silencieux ;
- journaux techniques sans secrets ni données sensibles inutiles ;
- configuration séparée du code et secrets exclus du dépôt Git ;
- tests automatisés et documentation d’exploitation.

Le développeur choisit une solution qui fonctionne sur Windows 11 en développement et peut être déployée sur le NAS sans dépendance à un service payant. Les versions exactes des composants sont fixées et documentées au démarrage du développement ; les dépendances sont verrouillées.

## 14. Sauvegarde, maintenance et exploitation

- La base de données et l’ensemble des fichiers persistants sont sauvegardés automatiquement selon une fréquence choisie par le développeur et documentée.
- La procédure de restauration est documentée et testée avant la mise en production.
- Les sauvegardes sont conservées dans un emplacement distinct des données de production lorsque le NAS le permet.
- Les préparations enregistrées sont conservées indéfiniment dans les données actives ; les sauvegardes ne remplacent pas cette conservation.
- Le déploiement doit permettre à l’administrateur de gérer l’application depuis son interface web sans accès direct au NAS pour les opérations courantes. Les opérations nécessitant un accès système sont décrites pour la personne chargée de l’installation et de la maintenance.

## 15. Plan de réalisation et critères d’acceptation

### 15.1 Phases

1. Préparer le dépôt, l’environnement Windows 11, la configuration et les tests de base.
2. Concevoir le modèle de données, les migrations et l’import initial ; produire et valider le rapport de migration.
3. Réaliser la bibliothèque, les fiches chants, la recherche, les filtres et le lecteur PDF.
4. Réaliser le calendrier, les règles, leur interface de validation et les comportements de sélection.
5. Réaliser le parcours de préparation, le récapitulatif, le glisser-déposer et les suppressions.
6. Réaliser les préparations enregistrées, leur classement, le partage par lien et la gestion des conflits de modification.
7. Réaliser l’export ZIP et ses contrôles.
8. Réaliser le guide liturgique, la page pédagogique et l’administration.
9. Déployer sur le NAS, configurer HTTPS, sauvegardes et restauration ; valider depuis plusieurs appareils.

### 15.2 Tests d’acceptation

- accès au site et préparation sans compte ; connexion administrateur protégée ;
- création, sauvegarde à chaque étape, ouverture, modification, suppression et partage d’une préparation ;
- classement automatique entre préparations en cours et précédentes ; conservation après redémarrage ;
- cohérence en cas de modifications simultanées ;
- recherche insensible à la casse et aux accents, filtres combinés, tri par pertinence ;
- affichage et consultation des partitions ; traitement des chants sans paroles ;
- respect des statuts recommandé, déconseillé et incompatible, avec les exceptions de célébrations validées ;
- entrée/envoi : un chant sélectionné à l’entrée ne peut pas être repris à l’envoi ;
- suppression d’un chant obligatoire : alerte non bloquante ; suppression d’un bonus : aucune alerte ;
- ZIP bloqué si un fichier requis manque ; ZIP autorisé avec alerte si une catégorie obligatoire n’a pas de chant ; paroles absentes signalées « Paroles inexistantes » ;
- aucune conservation serveur des ZIP après téléchargement ;
- migration initiale sans perte silencieuse et rapport des anomalies ;
- sauvegarde et restauration testées ; fonctionnement complet sur le NAS ;
- interface utilisable sur téléphone et ordinateur.

## 16. Décisions finales et gouvernance

Les décisions fonctionnelles décrites dans ce document sont définitives pour la version 1.0. Il n’existe plus de questions fonctionnelles ouvertes dans le cahier des charges.

Les choix techniques sont délégués au développeur, qui doit les documenter et les vérifier avant de les mettre en œuvre. Les règles liturgiques concrètes et leurs exceptions doivent être validées par l’administrateur avant activation ; cette validation est une étape d’exploitation et de contenu, non une question ouverte de spécification.

Toute évolution ultérieure doit être inscrite dans un journal de modifications avec date, version, description et conséquences fonctionnelles ou techniques. Les nouvelles catégories bonus peuvent être ajoutées par l’administrateur sans modifier les catégories principales définies ici.

---

## Historique

| Date | Version | Modification |
|---|---|---|
| 25/11/2026 | 1.0 | Finalisation à partir des décisions explicites du commanditaire. Remplacement de la v0.3 ; suppression des questions et incohérences résolues ; clarification des accès publics, préparations partagées, catégories, statuts, export, guide et déploiement. |
