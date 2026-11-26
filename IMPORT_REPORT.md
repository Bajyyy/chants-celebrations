# Rapport de migration initiale — bibliothèque de chants

Rapport généré le 2026-11-26T17:20:37.350Z. Un import de production a été exécuté.

## Sources analysées

- Classeur : `Index chants de messe (1).xlsx`
- Archive : `Chants-20261126T164817Z-1-001.zip`
- Feuille(s) : `Feuille 1` (1055 lignes, 64 colonnes)
- Blocs de catégories : 16; lignes de chants : 189.
- Disposition constatée : blocs fusionnés sur la ligne 3 ; quatre colonnes (marqueur, titre, lien audio, lien PDF) ou trois (titre, lien audio, lien PDF).
- Extraction temporaire de l’archive : 234 entrées PDF lues ; erreurs d’extraction : 0.
- Le classeur ne fournit ni colonnes auteur/compositeur ni paroles ; les paroles ne sont pas inventées et restent nulles.
- Les marqueurs de couleur sont conservés sans interprétation dans `liturgical_tags`.

## Résultat de l’analyse et de l’import

| Mesure | Résultat |
|---|---:|
| Lignes de chants trouvées | 189 |
| Associations exactes avec un PDF | 101 |
| Lignes avec partition PDF certaine et valide | 101 |
| Lignes source importées | 189 |
| Enregistrements créés | 251 |
| Enregistrements sans partition (correspondance incertaine/invalide) | 111 |
| Associations menant à un fichier PDF invalide | 1 |
| Lignes Excel sans association PDF exacte | 87 |
| Correspondances exactes ambiguës | 0 |
| PDF sans association exacte retenue | 138 |
| Fichiers PDF dans l’archive | 234 (232 signatures PDF valides) |
| Fichiers non PDF dans l’archive | 4 |
| Liens audio absents / externes à YouTube | 7 / 4 |

### Résultat de validation de l’import définitif

- Destination : **Base créée dans le dossier --data-dir explicitement fourni.** (production).
- Contrôles des associations chant/catégorie/fichier : **251/251 réussis**.
- Tous les enregistrements source pris en charge conservent le marqueur brut, les liens d’origine, la feuille/ligne Excel et les références de partition. Les suggestions de PDF incertaines ne sont jamais appliquées; les doublons Excel restent distincts.

## Répartition par catégorie source

| Bloc Excel | Lignes | Catégorie(s) cible(s) |
|---|---:|---|
| Chant d'entrée/sortie | 62 | Chant d’entrée ; Envoi |
| Kyrie | 3 | Kyrie |
| Prière pénitentiel | 5 | Prière pénitentielle |
| Sanctus | 10 | Sanctus |
| Actions de Grâce | 5 | Action de grâce |
| Prière Scoute | 1 | Prière scoute |
| Non classés | 8 | Non classés |
| Prière universelle | 8 | Prière universelle |
| Offertoire | 16 | Offertoire |
| Anamnèse | 10 | Anamnèse |
| Rite de la Paix | 2 | Rite de la Paix |
| Notre Père | 3 | Notre Père chanté |
| Agneau de Dieu | 11 | Agneau de Dieu |
| Communion | 18 | Communion |
| Gloire à Dieu | 10 | Gloria |
| Alléluia | 17 | Alléluia |

## Anomalies consignées après l’import

### Fichiers `.pdf` dont le contenu n’est pas un PDF valide

- `Chants/Noël/Dans une étable obscure.pdf` (29528 octets) — Le contenu ne commence pas par une signature PDF ; fichier possiblement HTML ou autre format.
- `Chants/14 - Communion/Comme Lui.pdf` (34727 octets) — Le contenu ne commence pas par une signature PDF ; fichier possiblement HTML ou autre format.

### Doublons possibles dans le classeur — conservés sans fusion

- Chant d'entrée/sortie — **Brûle en moi** : lignes 9 [🔴🟢], 10.
- Chant d'entrée/sortie — **Ne rentrez pas chez vous comme avant** : lignes 31 [🟢], 32 [🟢].
- Chant d'entrée/sortie — **Un ami** : lignes 47 [-], 48.
- Chant d'entrée/sortie — **Clameurs** : lignes 60 [🟢], 61.
- Sanctus — **Saint, le Dieu de l'univers** : lignes 6 [🟢], 7 [🟢].
- Notre Père — **Notre Père - Nikolaï Rimsky Korsakov** : lignes 4 [🟢], 5.
- Agneau de Dieu — **La paix soit avec nous** : lignes 10 [🟢], 11 [🟢].
- Alléluia — **Alléluia Taizé** : lignes 6 [🟢 ⚪🟡 🔴🔵], 7 [🟢 ⚪🟡 🔴🔵].

### Lien audio absent

- Prière pénitentiel — Pardonne nous Seigneur, nous sommes tes enfants (ligne 6).
- Prière universelle — Seigneur que l'on appelle Père (ligne 11).
- Offertoire — Notre Dieu s'est fait homme (ligne 19).
- Anamnèse — Anamnèse entrons dans son Église (ligne 4).
- Communion — Mangeons le pain de la vie (Bruno et Baptiste) (ligne 9).
- Gloire à Dieu — Gloria (ligne 9).
- Gloire à Dieu — gloria - bruno et baptiste (ligne 11).

### Liens audio externes à YouTube — conservés

- Chant d'entrée/sortie — Le vent des prophètes (ligne 28).
- Chant d'entrée/sortie — comme ses enfants (ligne 55).
- Anamnèse — Anamnèse C53-34 (ligne 13).
- Alléluia — Alleluia Wackenheim (ligne 11).

### Chants sans correspondance exacte — importés sans partition

- Chant d'entrée/sortie — **Allez Viens** (ligne 4) : conservé sans partition. Suggestions non appliquées : `Chants/01 - chant d_entrée_sortie/Allez pars.pdf` (0.545).
- Chant d'entrée/sortie — **Au cœur de la planète** (ligne 5). Suggestions non appliquées : `Chants/01 - chant d_entrée_sortie/Au coeur de la planète (chant LJ).pdf` (0.581); `Chants/02 - Kyrie/Messe de la trinite.pdf` (0.476); `Chants/01 - chant d_entrée_sortie/Le Sel de la Paix.pdf` (0.476).
- Chant d'entrée/sortie — **Train d'enfer** (ligne 11).
- Chant d'entrée/sortie — **Comment ne pas te louer** (ligne 14). Suggestions non appliquées : `Chants/01 - chant d_entrée_sortie/Comment ne pas te louer FRAT.pdf` (0.786).
- Chant d'entrée/sortie — **Criez de joie, Christ est ressucité** (ligne 15). Suggestions non appliquées : `Chants/01 - chant d_entrée_sortie/Criez de joie Christ est ressuscité.pdf` (0.857).
- Chant d'entrée/sortie — **De notre mieux** (ligne 16).
- Chant d'entrée/sortie — **En famille, en peuple, en Église** (ligne 20). Suggestions non appliquées : `Chants/01 - chant d_entrée_sortie/En famille en peuple en église A47-97.pdf` (0.703).
- Chant d'entrée/sortie — **Farfadets, un nouveau monde** (ligne 21). Suggestions non appliquées : `Chants/01 - chant d_entrée_sortie/Farfadets un nouveaux monde.pdf` (0.889).
- Chant d'entrée/sortie — **Dans la joie** (ligne 23).
- Chant d'entrée/sortie — **La caravane** (ligne 25). Suggestions non appliquées : `Chants/01 - chant d_entrée_sortie/La caravane Amplitude.pdf` (0.476).
- Chant d'entrée/sortie — **Love** (ligne 29).
- Chant d'entrée/sortie — **Oser en grand** (ligne 33). Suggestions non appliquées : `Chants/01 - chant d_entrée_sortie/Oser en grand (chant SG).pdf` (0.545).
- Chant d'entrée/sortie — **Peuple de Dieu, marche joyeux** (ligne 35). Suggestions non appliquées : `Chants/01 - chant d_entrée_sortie/Peuple de Dieu marche oyeux.pdf` (0.862); `Chants/Peuples Qui Marchez E 127.pdf` (0.483).
- Chant d'entrée/sortie — **Peuple de frères** (ligne 36). Suggestions non appliquées : `Chants/01 - chant d_entrée_sortie/Peuple de frères T122.pdf` (0.667).
- Chant d'entrée/sortie — **Prenons le large** (ligne 37). Suggestions non appliquées : `Chants/01 - chant d_entrée_sortie/Prenons le large avec Jésus.pdf` (0.556).
- Chant d'entrée/sortie — **Chant de la promesse** (ligne 39).
- Chant d'entrée/sortie — **Qu'il est formidable d'aimer** (ligne 41). Suggestions non appliquées : `Chants/01 - chant d_entrée_sortie/Qu_il est formidable d_aimer T67.pdf` (0.781).
- Chant d'entrée/sortie — **Un grand champ à moissonner** (ligne 49). Suggestions non appliquées : `Chants/01 - chant d_entrée_sortie/Un grand champ à moissonner T90.pdf` (0.806).
- Chant d'entrée/sortie — **Une lumière** (ligne 50). Suggestions non appliquées : `Chants/01 - chant d_entrée_sortie/une_lumiere_accords.pdf` (0.474); `Chants/Porter la lumière.pdf` (0.471).
- Chant d'entrée/sortie — **Viens** (ligne 51).
- Chant d'entrée/sortie — **Vivre debout** (ligne 52). Suggestions non appliquées : `Chants/01 - chant d_entrée_sortie/Vivre debout orchestré.pdf` (0.5); `Chants/16 - Prière Scoute/Prière scoute.pdf` (0.462).
- Chant d'entrée/sortie — **Le Souffle Scout** (ligne 59).
- Chant d'entrée/sortie — **Ouvrir les mains** (ligne 63).
- Kyrie — **Homme au millieur des hommes** (ligne 4). Suggestions non appliquées : `Chants/02 - Kyrie/Homme au milieu des hommes A220-1.pdf` (0.697).
- Kyrie — **Kyrie - Saint François Xavier** (ligne 5). Suggestions non appliquées : `Chants/02 - Kyrie/Messe de Saint François Xavier.pdf` (0.667); `Chants/02 - Kyrie/Kyrie Messe de Saint Francois Xavier.pdf` (0.639); `Chants/10 - Anamnèse/Anamnese Saint Francois Xavier.pdf` (0.633).
- Kyrie — **Kyrie - Messe de la Trinité** (ligne 6). Suggestions non appliquées : `Chants/02 - Kyrie/Messe de la trinite.pdf` (0.593).
- Prière pénitentiel — **Prends pitié - messe du FRAT** (ligne 5).
- Prière pénitentiel — **Pardonne nous Seigneur, nous sommes tes enfants** (ligne 6).
- Prière pénitentiel — **Messe d'Emmaüs** (ligne 7).
- Prière pénitentiel — **Seigneur toi qui connais** (ligne 8). Suggestions non appliquées : `Chants/03 - Prière pénitentielle/SeigneurToiQuiConnais.pdf` (0.833); `Chants/08 - Offertoire/Jésus, toi qui a promis.pdf` (0.5).
- Sanctus — **Sanctus - messe de la trinité** (ligne 4). Suggestions non appliquées : `Chants/02 - Kyrie/Messe de la trinite.pdf` (0.621); `Chants/09 - Sanctus/SANCTUS_Messe_Saint_Jean.pdf` (0.517).
- Sanctus — **Sanctus de Lourdes** (ligne 5). Suggestions non appliquées : `Chants/09 - Sanctus/Sactus de Lourdes.pdf` (0.833); `Chants/04 - Gloire à Dieu/gloria de lourdes.pdf` (0.556); `Chants/09 - Sanctus/Sanctus Jean Paul Artaud.pdf` (0.458).
- Sanctus — **Saint, le Dieu de l'univers** (ligne 6). Suggestions non appliquées : `Chants/09 - Sanctus/Saint le Dieu de-l_univers C 178.pdf` (0.688).
- Sanctus — **Saint, le Dieu de l'univers** (ligne 7). Suggestions non appliquées : `Chants/09 - Sanctus/Saint le Dieu de-l_univers C 178.pdf` (0.688).
- Sanctus — **Saint, Saint, Saint le Seigneur -messe d'emmaus** (ligne 9). Suggestions non appliquées : `Chants/09 - Sanctus/Saint le Seigneur messe d_emmaus.pdf` (0.617); `Chants/13 - Agneau de Dieu/Agneau de Dieu - Messe d_Emmaüs.pdf` (0.489).
- Sanctus — **Sanctus - Artaud** (ligne 10). Suggestions non appliquées : `Chants/09 - Sanctus/Sanctus Jean Paul Artaud.pdf` (0.542); `Chants/10 - Anamnèse/Anamnèse Artaud.pdf` (0.5).
- Sanctus — **Sanctus Messe de Saint Jean** (ligne 13). Suggestions non appliquées : `Chants/09 - Sanctus/SANCTUS_Messe_Saint_Jean.pdf` (0.741); `Chants/06 - Alléluia/alleluia messe de saint paul.pdf` (0.536).
- Actions de Grâce — **La première en chemin, Marie** (ligne 6). Suggestions non appliquées : `Chants/15 - actions de Grâce/La première en chemin.pdf` (0.679).
- Actions de Grâce — **Regarde l'étoile** (ligne 8).
- Non classés — **Nous avons vu** (ligne 4). Suggestions non appliquées : `Chants/Nous avons vu E120.pdf` (0.667).
- Non classés — **Peuple qui marchez** (ligne 5). Suggestions non appliquées : `Chants/Peuples Qui Marchez E 127.pdf` (0.68); `Chants/01 - chant d_entrée_sortie/Peuple de Dieu marche oyeux.pdf` (0.519).
- Prière universelle — **Accueille au creux de tes mains** (ligne 4). Suggestions non appliquées : `Chants/07 - Prière universelle/Accueille aux creux de tes mains.pdf` (0.938).
- Prière universelle — **Tu m'as montré le chemin de la vie** (ligne 8). Suggestions non appliquées : `Chants/07 - Prière universelle/tu m_as montre seigneur le chemin de la vie.pdf` (0.721); `Chants/14 - Communion/Mangeons le pain de la vie.pdf` (0.588); `Chants/14 - Communion/Mangeons le pain de la vie(1).pdf` (0.529).
- Prière universelle — **Viens Esprit de Dieu** (ligne 9). Suggestions non appliquées : `Chants/07 - Prière universelle/Viens Esprit de Dieu PUSH.pdf` (0.68); `Chants/07 - Prière universelle/Viens Esprit de sainteté.pdf` (0.667).
- Offertoire — **Céleste Jérusalem** (ligne 4). Suggestions non appliquées : `Chants/08 - Offertoire/CelesteJerusalem.pdf` (0.706).
- Offertoire — **Jésus, toi qui as promis** (ligne 8). Suggestions non appliquées : `Chants/08 - Offertoire/Jésus, toi qui a promis.pdf` (0.833).
- Offertoire — **Le pain dans nos mains** (ligne 9). Suggestions non appliquées : `Chants/08 - Offertoire/Le pain dans nos mains D520.pdf` (0.778); `Chants/Noël/Les anges dans nos campagnes.pdf` (0.571).
- Offertoire — **Les mains ouvertes** (ligne 10).
- Offertoire — **Ma vie Seigneur est à toi** (ligne 11). Suggestions non appliquées : `Chants/08 - Offertoire/Ma vie Seigneur est à toi - Agapê.pdf` (0.71); `Chants/09 - Sanctus/Saint le Seigneur messe d_emmaus.pdf` (0.469).
- Offertoire — **Ta nuit sera lumière de midi** (ligne 15). Suggestions non appliquées : `Chants/08 - Offertoire/Ta nuit sera lumière de mdi.pdf` (0.893).
- Offertoire — **Tout viens de toi, père très bon** (ligne 16). Suggestions non appliquées : `Chants/08 - Offertoire/Tout vient de toi, Père très bon  BY 48-77.pdf` (0.65).
- Anamnèse — **Anamnèse entrons dans son Église** (ligne 4).
- Anamnèse — **Anamnèse messe d'emmaüs** (ligne 6). Suggestions non appliquées : `Chants/06 - Alléluia/alleluia messe d_emmaus.pdf` (0.565); `Chants/13 - Agneau de Dieu/Agneau de Dieu - Messe d_Emmaüs.pdf` (0.552); `Chants/09 - Sanctus/Saint le Seigneur messe d_emmaus.pdf` (0.5).
- Anamnèse — **Anamnèse - P.U.S.H.** (ligne 7).
- Anamnèse — **Christ est venu** (ligne 9). Suggestions non appliquées : `Chants/10 - Anamnèse/Christ est venu C99.pdf` (0.737); `Chants/01 - chant d_entrée_sortie/Le christ est vivant.pdf` (0.6).
- Anamnèse — **Gloire à toi, qui étais mort** (ligne 10). Suggestions non appliquées : `Chants/10 - Anamnèse/Gloire à Toi, qui étais mort -Anamnèse Amazing grace.pdf` (0.46).
- Anamnèse — **anamnèse - messe du frat C42-51** (ligne 11). Suggestions non appliquées : `Chants/10 - Anamnèse/anamèse messe du frat C42-51.pdf` (0.806).
- Rite de la Paix — **La paix de Dieu soit avec nous (Evenou Shalom)** (ligne 4). Suggestions non appliquées : `Chants/13 - Agneau de Dieu/La paix soit avec nous.pdf` (0.514); `Chants/13 - Agneau de Dieu/Agnus - La paix soit avec nous.pdf` (0.45).
- Notre Père — **Notre Père - Glorious** (ligne 6). Suggestions non appliquées : `Chants/12 - Notre Père/Notre Père (Version Glorious).pdf` (0.593); `Chants/15 - actions de Grâce/AVE MARIA GLORIOUS.pdf` (0.524).
- Agneau de Dieu — **Agneau de Dieu - Mozart** (ligne 5). Suggestions non appliquées : `Chants/13 - Agneau de Dieu/Agneau de Dieu Artaud.pdf` (0.609); `Chants/13 - Agneau de Dieu/Agneau de Dieu pain partagé.pdf` (0.593); `Chants/13 - Agneau de Dieu/Agneau de Dieu PUSH.pdf` (0.565).
- Agneau de Dieu — **Agneau de Dieu - P.U.S.H.** (ligne 8). Suggestions non appliquées : `Chants/13 - Agneau de Dieu/Agneau_de_Dieu_Bach_Lecot.pdf` (0.52); `Chants/13 - Agneau de Dieu/Agneau de Dieu PUSH.pdf` (0.52); `Chants/13 - Agneau de Dieu/Agneau de Dieu AL145.pdf` (0.52).
- Agneau de Dieu — **Agneau de Dieu, le fils du Père** (ligne 9). Suggestions non appliquées : `Chants/13 - Agneau de Dieu/Agneau de Dieu pain partagé.pdf` (0.516); `Chants/13 - Agneau de Dieu/Agneau de Dieu - Messe d_Emmaüs.pdf` (0.484); `Chants/13 - Agneau de Dieu/Agneau_de_Dieu_Bach_Lecot.pdf` (0.452).
- Agneau de Dieu — **Agnus Dei - Saint François Xavier** (ligne 12). Suggestions non appliquées : `Chants/13 - Agneau de Dieu/Agnus Dei Messe de Saint Francois Xavier.pdf` (0.65); `Chants/10 - Anamnèse/Anamnese Saint Francois Xavier.pdf` (0.606); `Chants/02 - Kyrie/Messe de Saint François Xavier.pdf` (0.606).
- Agneau de Dieu — **Agneau de Dieu - Glorious** (ligne 14). Suggestions non appliquées : `Chants/13 - Agneau de Dieu/Agneau de Dieu Artaud.pdf` (0.6); `Chants/13 - Agneau de Dieu/Agneau de Dieu PUSH.pdf` (0.56); `Chants/13 - Agneau de Dieu/Agneau de Dieu AL145.pdf` (0.56).
- Communion — **Ce pain c'est l'amour qui se donne** (ligne 4). Suggestions non appliquées : `Chants/14 - Communion/Ce pain c_est l_amour qui se donne D26-99.pdf` (0.756).
- Communion — **Dieu nous a tous appelés** (ligne 7). Suggestions non appliquées : `Chants/14 - Communion/Dieu nous as tous appelés.pdf` (0.88).
- Communion — **Mangeons le pain de la vie (Bruno et Baptiste)** (ligne 9). Suggestions non appliquées : `Chants/14 - Communion/Mangeons le pain de la vie(1).pdf` (0.565); `Chants/14 - Communion/Mangeons le pain de la vie.pdf` (0.543).
- Communion — **Recevez le Christ** (ligne 12).
- Communion — **Trouver dans ma vie sa présence** (ligne 13). Suggestions non appliquées : `Chants/14 - Communion/Trouver dans ma vie ta présence.pdf` (0.903).
- Communion — **Regardez l'humilitez de Dieu** (ligne 18). Suggestions non appliquées : `Chants/14 - Communion/Regardez l_humilité de Dieu.pdf` (0.857).
- Communion — **Allez à Jésus, l'eucharistie** (ligne 19). Suggestions non appliquées : `Chants/14 - Communion/Allez à Jésus eucharistie.pdf` (0.75).
- Communion — **Donne-moi seulement de t'aimer** (ligne 20).
- Communion — **le seigneur est ma lumière et mon salut** (ligne 21). Suggestions non appliquées : `Chants/14 - Communion/Le Seigneur est ma lumiere et mon salut partition Dev 520.pdf` (0.667).
- Gloire à Dieu — **Comme un souffle fragile** (ligne 4). Suggestions non appliquées : `Chants/04 - Gloire à Dieu/Comme un souffle fragile U45.pdf` (0.821).
- Gloire à Dieu — **Gloire à Dieu dans le ciel** (ligne 6). Suggestions non appliquées : `Chants/04 - Gloire à Dieu/Gloire à Dieu dans le ciel C242.pdf` (0.742); `Chants/04 - Gloire à Dieu/gloire à dieu messe d_émmaus.pdf` (0.5); `Chants/04 - Gloire à Dieu/Gloire à Dieu P.Richard.pdf` (0.462).
- Gloire à Dieu — **Gloire à Dieu Patrick Richard** (ligne 7). Suggestions non appliquées : `Chants/04 - Gloire à Dieu/Gloire à Dieu P.Richard.pdf` (0.621); `Chants/04 - Gloire à Dieu/Gloire à Dieu dans le ciel C242.pdf` (0.452).
- Gloire à Dieu — **Gloire à Toi, Esprit de feu** (ligne 8). Suggestions non appliquées : `Chants/04 - Gloire à Dieu/GloireAToiEspritDeFeu.pdf` (0.63).
- Gloire à Dieu — **Gloire à Dieu Glorious - Messe de la Grace** (ligne 13). Suggestions non appliquées : `Chants/04 - Gloire à Dieu/gloire à dieu messe d_émmaus.pdf` (0.452).
- Alléluia — **Alléluia, acclamez terre entière** (ligne 4). Suggestions non appliquées : `Chants/06 - Alléluia/Acclamez terre entière.pdf` (0.656).
- Alléluia — **Alléluia (cathé)** (ligne 5). Suggestions non appliquées : `Chants/06 - Alléluia/Alleluia Hé.pdf` (0.5); `Chants/06 - Alléluia/Alleluia Wackenheim.pdf` (0.474); `Chants/06 - Alléluia/Alleluia de Taize.pdf` (0.471).
- Alléluia — **Alléluia Taizé** (ligne 6). Suggestions non appliquées : `Chants/06 - Alléluia/Alleluia de Taize.pdf` (0.588); `Chants/06 - Alléluia/Alleluia 1.pdf` (0.5); `Chants/06 - Alléluia/Alleluia Hé.pdf` (0.5).
- Alléluia — **Alléluia Taizé** (ligne 7). Suggestions non appliquées : `Chants/06 - Alléluia/Alleluia de Taize.pdf` (0.588); `Chants/06 - Alléluia/Alleluia 1.pdf` (0.5); `Chants/06 - Alléluia/Alleluia Hé.pdf` (0.5).
- Alléluia — **Alléluia emmaüs** (ligne 9). Suggestions non appliquées : `Chants/06 - Alléluia/Alleluia de Taize.pdf` (0.529); `Chants/06 - Alléluia/Alléluia (Cléophas).pdf` (0.529); `Chants/06 - Alléluia/alleluia messe d_emmaus.pdf` (0.522).
- Alléluia — **Alléluia, proclamez que le Seigneur est bon** (ligne 10).
- Alléluia — **Dieu est une fête aujourd'hui** (ligne 13). Suggestions non appliquées : `Chants/06 - Alléluia/Dieu est une fête.pdf` (0.517).
- Alléluia — **Nous annonçons le Roi** (ligne 14). Suggestions non appliquées : `Chants/06 - Alléluia/Nous annonçons le roi JEM0799.pdf` (0.621).
- Alléluia — **Avec ce chant j'écrirais ma vie** (ligne 19). Suggestions non appliquées : `Chants/06 - Alléluia/avec ce chant j_écrirai ma vie.pdf` (0.871).

## Correspondances retenues par nom exact

| Feuille / ligne | Catégorie source | Chant | PDF dans l’archive | État |
|---|---|---|---|---|
| Feuille 1!6 | Chant d'entrée/sortie | Au puits de la rencontre | `Chants/01 - chant d_entrée_sortie/Au puits de la rencontre.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!7 | Chant d'entrée/sortie | Au soleil de nos rencontres | `Chants/01 - chant d_entrée_sortie/Au soleil de nos rencontres.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!8 | Chant d'entrée/sortie | Avec ma tribu | `Chants/01 - chant d_entrée_sortie/Avec ma tribu.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!9 | Chant d'entrée/sortie | Brûle en moi | `Chants/01 - chant d_entrée_sortie/Brûle en moi.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!10 | Chant d'entrée/sortie | Brûle en moi | `Chants/01 - chant d_entrée_sortie/Brûle en moi.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!12 | Chant d'entrée/sortie | Chantez, priez, célébrez le Seigneur | `Chants/01 - chant d_entrée_sortie/Chantez, priez, célébrez le Seigneur.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!13 | Chant d'entrée/sortie | Comme un appel | `Chants/01 - chant d_entrée_sortie/Comme un appel.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!17 | Chant d'entrée/sortie | Des couleurs sur mon chemin | `Chants/01 - chant d_entrée_sortie/Des couleurs sur mon chemin.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!18 | Chant d'entrée/sortie | Des milliards de chemins | `Chants/01 - chant d_entrée_sortie/Des milliards de chemins.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!19 | Chant d'entrée/sortie | Des signes de fraternité | `Chants/01 - chant d_entrée_sortie/Des signes de fraternité.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!22 | Chant d'entrée/sortie | Je sais que tu veux mon bonheur | `Chants/01 - chant d_entrée_sortie/Je sais que tu veux mon bonheur.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!24 | Chant d'entrée/sortie | Jubilez, criez de joie | `Chants/01 - chant d_entrée_sortie/Jubilez criez de joie.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!26 | Chant d'entrée/sortie | Le monde m'appelle | `Chants/01 - chant d_entrée_sortie/Le monde m_appelle.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!27 | Chant d'entrée/sortie | Le sel de la paix | `Chants/01 - chant d_entrée_sortie/Le Sel de la Paix.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!28 | Chant d'entrée/sortie | Le vent des prophètes | `Chants/01 - chant d_entrée_sortie/le vent des prophètes.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!30 | Chant d'entrée/sortie | Mets ta joie dans le Seigneur | `Chants/01 - chant d_entrée_sortie/mets-ta-joie-dans-le-seigneur.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!31 | Chant d'entrée/sortie | Ne rentrez pas chez vous comme avant | `Chants/01 - chant d_entrée_sortie/Ne rentrez pas chez vous comme avant.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!32 | Chant d'entrée/sortie | Ne rentrez pas chez vous comme avant | `Chants/01 - chant d_entrée_sortie/Ne rentrez pas chez vous comme avant.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!34 | Chant d'entrée/sortie | Père, Fils et Saint Esprit | `Chants/01 - chant d_entrée_sortie/Pere, Fils et Saint Esprit.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!38 | Chant d'entrée/sortie | Prêtre, prophète et Roi | `Chants/01 - chant d_entrée_sortie/Pretre Prophete Et Roi.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!40 | Chant d'entrée/sortie | Qu'exulte tout l'univers | `Chants/01 - chant d_entrée_sortie/Qu_exulte tout l_univers.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!42 | Chant d'entrée/sortie | Que ma bouche chante ta louange | `Chants/01 - chant d_entrée_sortie/Que ma bouche chante ta louange.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!43 | Chant d'entrée/sortie | Que vive mon ame à te louer | `Chants/01 - chant d_entrée_sortie/Que vive mon âme à te louer.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!44 | Chant d'entrée/sortie | Rêve d'un monde | `Chants/01 - chant d_entrée_sortie/Rêve d_un monde.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!45 | Chant d'entrée/sortie | Signes par milliers | `Chants/01 - chant d_entrée_sortie/Signes par milliers.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!46 | Chant d'entrée/sortie | Souffle imprévisible | `Chants/01 - chant d_entrée_sortie/Souffle imprévisible.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!47 | Chant d'entrée/sortie | Un ami | `Chants/01 - chant d_entrée_sortie/Un ami.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!48 | Chant d'entrée/sortie | Un ami | `Chants/01 - chant d_entrée_sortie/Un ami.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!53 | Chant d'entrée/sortie | Vivre ensemble | `Chants/01 - chant d_entrée_sortie/Vivre ensemble.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!54 | Chant d'entrée/sortie | Allez, pars | `Chants/01 - chant d_entrée_sortie/Allez pars.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!55 | Chant d'entrée/sortie | comme ses enfants | `Chants/01 - chant d_entrée_sortie/comme ses enfants.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!56 | Chant d'entrée/sortie | Il faut préparer le chemin | `Chants/01 - chant d_entrée_sortie/il faut preparer le chemin.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!57 | Chant d'entrée/sortie | Il est temps de quitter vos tombeaux | `Chants/01 - chant d_entrée_sortie/Il est temps de quitter vos tombeaux.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!58 | Chant d'entrée/sortie | Esprit de lumière, esprit créateur | `Chants/01 - chant d_entrée_sortie/Esprit de lumiere esprit createur.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!60 | Chant d'entrée/sortie | Clameurs | `Chants/01 - chant d_entrée_sortie/Clameurs.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!61 | Chant d'entrée/sortie | Clameurs | `Chants/01 - chant d_entrée_sortie/Clameurs.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!62 | Chant d'entrée/sortie | Rendons Gloire à notre Dieu | `Chants/01 - chant d_entrée_sortie/Rendons gloire à notre Dieu.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!64 | Chant d'entrée/sortie | Que vienne ton règne | `Chants/01 - chant d_entrée_sortie/Que vienne ton règne.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!65 | Chant d'entrée/sortie | Je veux te glorifier | `Chants/01 - chant d_entrée_sortie/Je veux te glorifier.pdf` | Importé (2 catégorie(s)) |
| Feuille 1!4 | Prière pénitentiel | J'ai vu des fleuves d'eau vive | `Chants/03 - Prière pénitentielle/J_ai vu des fleuves d_eau vive.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!8 | Sanctus | Saint est le Seigneur | `Chants/09 - Sanctus/Saint est le seigneur.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!11 | Sanctus | Sanctus - Saint François Xavier | `Chants/09 - Sanctus/Sanctus Saint François Xavier.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!12 | Sanctus | Louange Eucharistique | `Chants/09 - Sanctus/Louange eucharistique.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!4 | Actions de Grâce | Ave Maria - Glorious | `Chants/15 - actions de Grâce/AVE MARIA GLORIOUS.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!5 | Actions de Grâce | Couronnée d'étoiles | `Chants/15 - actions de Grâce/Couronnée d_étoiles.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!7 | Actions de Grâce | Marie, témoin d'une espérance | `Chants/15 - actions de Grâce/Marie témoin d_une espérance.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!4 | Prière Scoute | Prière Scoute | `Chants/16 - Prière Scoute/Prière scoute.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!6 | Non classés | Porter la lumière | `Chants/Porter la lumière.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!7 | Non classés | Ta parole nous réveille | `Chants/Ta Parole Nous Réveille.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!8 | Non classés | Viens, sois ma lumière | `Chants/Viens sois ma lumière.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!9 | Non classés | psaume 95 : aujourd'hui un sauveur nous est né | `Chants/05 - Psaume (voir le psaume du jour)/psaume 95 - aujourd_hui un sauveur nous est né.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!10 | Non classés | douce nuit | `Chants/Noël/douce nuit.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!11 | Non classés | Il est né le divine enfant | `Chants/Noël/il est né le divine enfant.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!5 | Prière universelle | Dans ta miséricorde | `Chants/07 - Prière universelle/Dans ta miséricorde.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!6 | Prière universelle | Notre Père, nous te supplions humblement | `Chants/07 - Prière universelle/Notre Père nous te supplions humblement.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!7 | Prière universelle | Pour les hommes et pour les femmes | `Chants/07 - Prière universelle/Pour les hommes et pour les femmes.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!10 | Prière universelle | Viens esprit de sainteté | `Chants/07 - Prière universelle/Viens Esprit de sainteté.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!11 | Prière universelle | Seigneur que l'on appelle Père | `Chants/07 - Prière universelle/Seigneur que l_on appelle Pere.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!5 | Offertoire | Humblement dans le silence | `Chants/08 - Offertoire/Humblement dans le silence.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!6 | Offertoire | Je veux n'être qu'à Toi | `Chants/08 - Offertoire/Je veux n_être qu_à Toi.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!7 | Offertoire | Je viens vers toi, Jésus | `Chants/08 - Offertoire/Je viens vers toi Jesus.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!12 | Offertoire | Qui regarde vers lui | `Chants/08 - Offertoire/Qui regarde vers lui.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!13 | Offertoire | Si la mer se déchaine | `Chants/08 - Offertoire/Si la mer se déchaine.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!14 | Offertoire | Sois témoin | `Chants/08 - Offertoire/Sois Témoin.PDF` | Importé (1 catégorie(s)) |
| Feuille 1!17 | Offertoire | Contre vents et marées | `Chants/08 - Offertoire/Contre Vents et Marées.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!18 | Offertoire | Chaque enfant est une étoile | `Chants/08 - Offertoire/Chaque enfant est une étoile.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!19 | Offertoire | Notre Dieu s'est fait homme | `Chants/08 - Offertoire/Notre Dieu s_est fait homme.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!5 | Anamnèse | Anamnèse - Artaud | `Chants/10 - Anamnèse/Anamnèse Artaud.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!8 | Anamnèse | Anamnèse - Saint François Xavier | `Chants/10 - Anamnèse/Anamnese Saint Francois Xavier.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!12 | Anamnèse | saint le très haut | `Chants/10 - Anamnèse/saint le très haut.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!13 | Anamnèse | Anamnèse C53-34 | `Chants/10 - Anamnèse/anamnèse C53-34.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!5 | Rite de la Paix | La paix elle aura ton visage | `Chants/11 - rite de la Paix/La paix elle aura ton visage.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!4 | Notre Père | Notre Père - Nikolaï Rimsky Korsakov | `Chants/12 - Notre Père/Notre Pere - Nikolaï Rimsky Korsakov.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!5 | Notre Père | Notre Père - Nikolaï Rimsky Korsakov | `Chants/12 - Notre Père/Notre Pere - Nikolaï Rimsky Korsakov.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!4 | Agneau de Dieu | Agneau de Dieu, pain partagé | `Chants/13 - Agneau de Dieu/Agneau de Dieu pain partagé.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!6 | Agneau de Dieu | Agneau de Dieu - Artaud | `Chants/13 - Agneau de Dieu/Agneau de Dieu Artaud.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!7 | Agneau de Dieu | À l'agneau de Dieu | `Chants/13 - Agneau de Dieu/A l_agneau de dieu.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!10 | Agneau de Dieu | La paix soit avec nous | `Chants/13 - Agneau de Dieu/La paix soit avec nous.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!11 | Agneau de Dieu | La paix soit avec nous | `Chants/13 - Agneau de Dieu/La paix soit avec nous.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!13 | Agneau de Dieu | La paix elle aura ton visage | `Chants/13 - Agneau de Dieu/La paix elle aura Ton visage.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!5 | Communion | Comme lui | `Chants/14 - Communion/Comme Lui.pdf` | PDF invalide — non importé |
| Feuille 1!6 | Communion | Demeurez en mon amour | `Chants/14 - Communion/Demeurez en mon amour.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!8 | Communion | Le Seigneur nous a aimés | `Chants/14 - Communion/Le Seigneur nous a aimés.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!10 | Communion | Pain des merveilles | `Chants/14 - Communion/Pain des merveilles.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!11 | Communion | Prenez et mangez | `Chants/14 - Communion/Prenez et mangez.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!14 | Communion | Tu fais ta demeure en nous | `Chants/14 - Communion/Tu fais ta demeure en nous.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!15 | Communion | Venez approchons-nous | `Chants/14 - Communion/Venez, approchons-nous.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!16 | Communion | Voici le corps et le sang du Seigneur | `Chants/14 - Communion/Voici le corps et le sang du Seigneur.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!17 | Communion | Nous recevons le même pain | `Chants/14 - Communion/Nous recevons le meme pain.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!5 | Gloire à Dieu | Gloire à Dieu FRAT | `Chants/04 - Gloire à Dieu/Gloire à Dieu - Frat.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!9 | Gloire à Dieu | Gloria | `Chants/04 - Gloire à Dieu/Gloria.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!10 | Gloire à Dieu | gloire à dieu messe d'émmaus | `Chants/04 - Gloire à Dieu/gloire à dieu messe d_émmaus.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!11 | Gloire à Dieu | gloria - bruno et baptiste | `Chants/04 - Gloire à Dieu/Gloria  Bruno et baptiste.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!12 | Gloire à Dieu | gloria de Lourdes | `Chants/04 - Gloire à Dieu/gloria de lourdes.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!8 | Alléluia | Alléluia hé | `Chants/06 - Alléluia/Alleluia Hé.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!11 | Alléluia | Alleluia Wackenheim | `Chants/06 - Alléluia/Alleluia Wackenheim.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!12 | Alléluia | Chante Alléluia au Seigneur | `Chants/06 - Alléluia/Chante Alleluia au Seigneur.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!15 | Alléluia | Resucitó | `Chants/06 - Alléluia/resucito.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!16 | Alléluia | Yezu azali awa | `Chants/06 - Alléluia/Yezu azali awa.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!17 | Alléluia | Alleluia, O Jesus | `Chants/06 - Alléluia/alléluia ô jesus.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!18 | Alléluia | Alleluia messe de saint paul | `Chants/06 - Alléluia/alleluia messe de saint paul.pdf` | Importé (1 catégorie(s)) |
| Feuille 1!20 | Alléluia | Alléluia de Schütz | `Chants/06 - Alléluia/Alléluia de Schütz.pdf` | Importé (1 catégorie(s)) |

## Fichiers PDF sans correspondance exacte retenue

- `Chants/Avec la Grace de Dieu partitions.pdf`
- `Chants/15 - actions de Grâce/La première en chemin.pdf` — suggestions : Feuille 1!row 6 — Actions de Grâce (0.778); Feuille 1!row 56 — Chant d'entrée/sortie (0.577); Feuille 1!row 18 — Chant d'entrée/sortie (0.458)
- `Chants/13 - Agneau de Dieu/Agneau_de_Dieu_Bach_Lecot.pdf` — suggestions : Feuille 1!row 5 — Agneau de Dieu (0.64); Feuille 1!row 6 — Agneau de Dieu (0.64); Feuille 1!row 8 — Agneau de Dieu (0.64)
- `Chants/Peuples Qui Marchez E 127.pdf` — suggestions : Feuille 1!row 5 — Non classés (0.72); Feuille 1!row 35 — Chant d'entrée/sortie (0.5)
- `Chants/10 - Anamnèse/anamèse messe du frat C42-51.pdf` — suggestions : Feuille 1!row 11 — Anamnèse (0.966); Feuille 1!row 6 — Anamnèse (0.536)
- `Chants/12 - Notre Père/Notre Père Rimsky.pdf` — suggestions : Feuille 1!row 6 — Notre Père (0.632); Feuille 1!row 4 — Notre Père (0.54); Feuille 1!row 5 — Notre Père (0.54)
- `Chants/09 - Sanctus/Saint est le Seigneur C 178.pdf` — suggestions : Feuille 1!row 8 — Sanctus (0.778); Feuille 1!row 9 — Sanctus (0.5)
- `Chants/10 - Anamnèse/Gloire à Toi, qui étais mort -Anamnèse Amazing grace.pdf` — suggestions : Feuille 1!row 10 — Anamnèse (0.563); Feuille 1!row 13 — Gloire à Dieu (0.48)
- `Chants/09 - Sanctus/Sanctus Jean Paul Artaud.pdf` — suggestions : Feuille 1!row 10 — Sanctus (0.583); Feuille 1!row 5 — Sanctus (0.5); Feuille 1!row 6 — Agneau de Dieu (0.5)
- `Chants/06 - Alléluia/alleluia messe d_emmaus.pdf` — suggestions : Feuille 1!row 6 — Anamnèse (0.696); Feuille 1!row 18 — Alléluia (0.679); Feuille 1!row 9 — Alléluia (0.652)
- `Chants/10 - Anamnèse/Anamnese C32-61.pdf` — suggestions : Feuille 1!row 13 — Anamnèse (0.733); Feuille 1!row 7 — Anamnèse (0.625); Feuille 1!row 5 — Anamnèse (0.6)
- `Chants/05 - Psaume (voir le psaume du jour)/Psaume__66.pdf`
- `Chants/06 - Alléluia/Alleluia 1.pdf` — suggestions : Feuille 1!row 8 — Alléluia (0.9); Feuille 1!row 5 — Alléluia (0.643); Feuille 1!row 6 — Alléluia (0.643)
- `Chants/09 - Sanctus/Saint le Dieu de-l_univers C 178.pdf` — suggestions : Feuille 1!row 6 — Sanctus (0.813); Feuille 1!row 7 — Sanctus (0.813)
- `Chants/Noël/Viens Emmanuel.pdf` — suggestions : Feuille 1!row 11 — Communion (0.5); Feuille 1!row 8 — Non classés (0.476); Feuille 1!row 51 — Chant d'entrée/sortie (0.45)
- `Chants/10 - Anamnèse/Anamnèse GRZYBOWSKI.pdf` — suggestions : Feuille 1!row 5 — Anamnèse (0.526); Feuille 1!row 7 — Anamnèse (0.526); Feuille 1!row 13 — Anamnèse (0.474)
- `Chants/Noël/Douce nuit, sainte nuit.pdf` — suggestions : Feuille 1!row 10 — Non classés (0.6)
- `Chants/03 - Prière pénitentielle/Pardonne nous.pdf`
- `Chants/06 - Alléluia/Acclamez terre entière.pdf` — suggestions : Feuille 1!row 4 — Alléluia (0.71)
- `Chants/08 - Offertoire/Tout vient de toi, Père très bon  BY 48-77.pdf` — suggestions : Feuille 1!row 16 — Offertoire (0.75)
- `Chants/11 - rite de la Paix/Evenou Shalom.pdf`
- `Chants/08 - Offertoire/CelesteJerusalem.pdf` — suggestions : Feuille 1!row 4 — Offertoire (0.941)
- `Chants/Noël/C_est Noel tous les jours.pdf`
- `Chants/Noël/Bondissez.pdf`
- `Chants/04 - Gloire à Dieu/[INTERDIT] ON NE FAIT PLUS CELUI LA Gloire à Dieu messe d_Emmaüs.pdf` — suggestions : Feuille 1!row 9 — Sanctus (0.452); Feuille 1!row 10 — Gloire à Dieu (0.452)
- `Chants/06 - Alléluia/Nous annonçons le roi JEM0799.pdf` — suggestions : Feuille 1!row 14 — Alléluia (0.724)
- `Chants/Noël/Hymne À La Nuit - Rameau.pdf`
- `Chants/05 - Psaume (voir le psaume du jour)/Cantique de Daniel.pdf`
- `Chants/15 - actions de Grâce/Regarde l_étoile, invoque Marie.pdf` — suggestions : Feuille 1!row 8 — Actions de Grâce (0.533); Feuille 1!row 18 — Communion (0.5)
- `Chants/06 - Alléluia/Dieu est une fête.pdf` — suggestions : Feuille 1!row 13 — Alléluia (0.6); Feuille 1!row 10 — Prière universelle (0.458)
- `Chants/05 - Psaume (voir le psaume du jour)/Psaume 102.pdf`
- `Chants/09 - Sanctus/SANCTUS_Messe_Saint_Jean.pdf` — suggestions : Feuille 1!row 13 — Sanctus (0.9); Feuille 1!row 4 — Sanctus (0.593); Feuille 1!row 18 — Alléluia (0.5)
- `Chants/02 - Kyrie/Homme au milieu des hommes A220-1.pdf` — suggestions : Feuille 1!row 4 — Kyrie (0.727)
- `Chants/04 - Gloire à Dieu/Gloire à Dieu dans le ciel C242.pdf` — suggestions : Feuille 1!row 6 — Gloire à Dieu (0.839); Feuille 1!row 10 — Gloire à Dieu (0.581); Feuille 1!row 7 — Gloire à Dieu (0.548)
- `Chants/04 - Gloire à Dieu/Comme un souffle fragile U45.pdf` — suggestions : Feuille 1!row 4 — Gloire à Dieu (0.857)
- `Chants/02 - Kyrie/Kyrie Messe de Saint Francois Xavier.pdf` — suggestions : Feuille 1!row 5 — Kyrie (0.75); Feuille 1!row 8 — Anamnèse (0.694); Feuille 1!row 12 — Agneau de Dieu (0.694)
- `Chants/04 - Gloire à Dieu/GloireAToiEspritDeFeu.pdf` — suggestions : Feuille 1!row 8 — Gloire à Dieu (0.808)
- `Chants/01 - chant d_entrée_sortie/Promesse scoute.pdf` — suggestions : Feuille 1!row 4 — Prière Scoute (0.733)
- `Chants/13 - Agneau de Dieu/Agneau de Dieu PUSH.pdf` — suggestions : Feuille 1!row 8 — Agneau de Dieu (0.864); Feuille 1!row 5 — Agneau de Dieu (0.714); Feuille 1!row 6 — Agneau de Dieu (0.714)
- `Chants/13 - Agneau de Dieu/Agnus - La paix soit avec nous.pdf` — suggestions : Feuille 1!row 10 — Agneau de Dieu (0.786); Feuille 1!row 11 — Agneau de Dieu (0.786); Feuille 1!row 4 — Rite de la Paix (0.45)
- `Chants/13 - Agneau de Dieu/Agneau de Dieu AL145.pdf` — suggestions : Feuille 1!row 6 — Agneau de Dieu (0.762); Feuille 1!row 5 — Agneau de Dieu (0.714); Feuille 1!row 14 — Agneau de Dieu (0.696)
- `Chants/08 - Offertoire/Jésus, toi qui a promis.pdf` — suggestions : Feuille 1!row 8 — Offertoire (0.957); Feuille 1!row 8 — Prière pénitentiel (0.5)
- `Chants/05 - Psaume (voir le psaume du jour)/psaume-111 lumière des cœurs droits.pdf`
- `Chants/02 - Kyrie/Messe de la trinite.pdf` — suggestions : Feuille 1!row 6 — Kyrie (0.76); Feuille 1!row 4 — Sanctus (0.704); Feuille 1!row 19 — Chant d'entrée/sortie (0.542)
- `Chants/Noël/C_est Noel.pdf`
- `Chants/10 - Anamnèse/Anamnèse PUSH.pdf` — suggestions : Feuille 1!row 7 — Anamnèse (0.813); Feuille 1!row 5 — Anamnèse (0.6); Feuille 1!row 13 — Anamnèse (0.6)
- `Chants/01 - chant d_entrée_sortie/Peuple de frères T122.pdf` — suggestions : Feuille 1!row 36 — Chant d'entrée/sortie (0.762); Feuille 1!row 35 — Chant d'entrée/sortie (0.464)
- `Chants/06 - Alléluia/Alleluia de Taize.pdf` — suggestions : Feuille 1!row 6 — Alléluia (0.9); Feuille 1!row 7 — Alléluia (0.9); Feuille 1!row 20 — Alléluia (0.667)
- `Chants/03 - Prière pénitentielle/Prière pénitentielle GRZYBOWSKI.pdf`
- `Chants/Noël/Vive le vent.pdf` — suggestions : Feuille 1!row 52 — Chant d'entrée/sortie (0.5)
- `Chants/03 - Prière pénitentielle/Messe du frat prends pitié.pdf` — suggestions : Feuille 1!row 5 — Prière pénitentiel (0.9)
- `Chants/01 - chant d_entrée_sortie/Caravelles SGDF - Train d enfer.pdf` — suggestions : Feuille 1!row 11 — Chant d'entrée/sortie (0.45)
- `Chants/08 - Offertoire/Le pain dans nos mains D520.pdf` — suggestions : Feuille 1!row 9 — Offertoire (0.815)
- `Chants/12 - Notre Père/Notre Père (Version Glorious).pdf` — suggestions : Feuille 1!row 6 — Notre Père (0.704); Feuille 1!row 4 — Actions de Grâce (0.481); Feuille 1!row 14 — Agneau de Dieu (0.481)
- `Chants/Noël/Ô miracle d_amour.pdf` — suggestions : Feuille 1!row 6 — Communion (0.476)
- `Chants/05 - Psaume (voir le psaume du jour)/Psaume 18.pdf`
- `Chants/09 - Sanctus/Saint le Seigneur messe d_emmaus.pdf` — suggestions : Feuille 1!row 9 — Sanctus (0.9); Feuille 1!row 6 — Anamnèse (0.625); Feuille 1!row 10 — Gloire à Dieu (0.625)
- `Chants/Nous avons vu E120.pdf` — suggestions : Feuille 1!row 4 — Non classés (0.722); Feuille 1!row 14 — Alléluia (0.476); Feuille 1!row 17 — Communion (0.462)
- `Chants/05 - Psaume (voir le psaume du jour)/Psaume 147.pdf`
- `Chants/06 - Alléluia/Alleluia Psaume 117.pdf` — suggestions : Feuille 1!row 5 — Alléluia (0.579); Feuille 1!row 6 — Alléluia (0.579); Feuille 1!row 7 — Alléluia (0.579)
- `Chants/08 - Offertoire/Ma vie Seigneur est à toi - Agapê.pdf` — suggestions : Feuille 1!row 11 — Offertoire (0.806); Feuille 1!row 8 — Communion (0.452)
- `Chants/01 - chant d_entrée_sortie/Vivre debout orchestré.pdf` — suggestions : Feuille 1!row 52 — Chant d'entrée/sortie (0.6)
- `Chants/Noël/Glory alleluia.pdf` — suggestions : Feuille 1!row 8 — Alléluia (0.45)
- `Chants/Noël/Bienvenue - Glorious.pdf` — suggestions : Feuille 1!row 6 — Notre Père (0.579); Feuille 1!row 4 — Actions de Grâce (0.556); Feuille 1!row 14 — Agneau de Dieu (0.522)
- `Chants/01 - chant d_entrée_sortie/Un grand champ à moissonner T90.pdf` — suggestions : Feuille 1!row 49 — Chant d'entrée/sortie (0.871)
- `Chants/Noël/Les anges dans nos campagnes.pdf` — suggestions : Feuille 1!row 9 — Offertoire (0.607)
- `Chants/01 - chant d_entrée_sortie/Love - Gianadda.pdf` — suggestions : Feuille 1!row 29 — Chant d'entrée/sortie (0.45)
- `Chants/Noël/Minuit Chrétiens En Do.pdf`
- `Chants/Noël/Il est né, c_est Jésus.pdf` — suggestions : Feuille 1!row 7 — Offertoire (0.478); Feuille 1!row 11 — Non classés (0.462)
- `Chants/10 - Anamnèse/Christ est venu C99.pdf` — suggestions : Feuille 1!row 9 — Anamnèse (0.789)
- `Chants/05 - Psaume (voir le psaume du jour)/Psaume 18(1).pdf`
- `Chants/01 - chant d_entrée_sortie/une_lumiere_accords.pdf` — suggestions : Feuille 1!row 50 — Chant d'entrée/sortie (0.6)
- `Chants/08 - Offertoire/Ta nuit sera lumière de mdi.pdf` — suggestions : Feuille 1!row 15 — Offertoire (0.964)
- `Chants/01 - chant d_entrée_sortie/Le Souffle Scout - Les Patates Flambées.pdf`
- `Chants/06 - Alléluia/Alléluia (Cléophas).pdf` — suggestions : Feuille 1!row 5 — Alléluia (0.647); Feuille 1!row 9 — Alléluia (0.647); Feuille 1!row 8 — Alléluia (0.588)
- `Chants/13 - Agneau de Dieu/Agneau de Dieu - Messe d_Emmaüs.pdf` — suggestions : Feuille 1!row 10 — Gloire à Dieu (0.724); Feuille 1!row 6 — Anamnèse (0.69); Feuille 1!row 4 — Agneau de Dieu (0.586)
- `Chants/Noël/Dans une étable obscure.pdf` (contenu PDF invalide)
- `Chants/01 - chant d_entrée_sortie/Le christ est vivant.pdf` — suggestions : Feuille 1!row 9 — Anamnèse (0.65)
- `Chants/06 - Alléluia/avec ce chant j_écrirai ma vie.pdf` — suggestions : Feuille 1!row 19 — Alléluia (0.968)
- `Chants/05 - Psaume (voir le psaume du jour)/Psaume-117.pdf`
- `Chants/Noël/Entre le bœuf et l_âne gris.pdf` — suggestions : Feuille 1!row 6 — Sanctus (0.464); Feuille 1!row 7 — Sanctus (0.464)
- `Chants/01 - chant d_entrée_sortie/Comment ne pas te louer FRAT.pdf` — suggestions : Feuille 1!row 14 — Chant d'entrée/sortie (0.821)
- `Chants/01 - chant d_entrée_sortie/Ouvrir les mains cueillir la lumiere.pdf` — suggestions : Feuille 1!row 63 — Chant d'entrée/sortie (0.54); Feuille 1!row 8 — Non classés (0.472)
- `Chants/05 - Psaume (voir le psaume du jour)/Psaume-103-0 O Seigneur Ordo.pdf` — suggestions : Feuille 1!row 8 — Sanctus (0.464)
- `Chants/01 - chant d_entrée_sortie/Peuple de Dieu marche oyeux.pdf` — suggestions : Feuille 1!row 35 — Chant d'entrée/sortie (0.964); Feuille 1!row 5 — Non classés (0.556); Feuille 1!row 36 — Chant d'entrée/sortie (0.481)
- `Chants/05 - Psaume (voir le psaume du jour)/psaume 127.pdf`
- `Chants/01 - chant d_entrée_sortie/La caravane Amplitude.pdf` — suggestions : Feuille 1!row 25 — Chant d'entrée/sortie (0.524)
- `Chants/01 - chant d_entrée_sortie/Farfadets un nouveaux monde.pdf` — suggestions : Feuille 1!row 21 — Chant d'entrée/sortie (0.963)
- `Chants/05 - Psaume (voir le psaume du jour)/Psaume 144 1 Proche-est-le-Seigneur.pdf` — suggestions : Feuille 1!row 8 — Sanctus (0.514); Feuille 1!row 30 — Chant d'entrée/sortie (0.486); Feuille 1!row 12 — Chant d'entrée/sortie (0.457)
- `Chants/14 - Communion/Ce pain c_est l_amour qui se donne D26-99.pdf` — suggestions : Feuille 1!row 4 — Communion (0.829)
- `Chants/Noël/Joy to the World - Haendel.pdf`
- `Chants/Noël/Sa maman l_appelait Jésus.pdf`
- `Chants/01 - chant d_entrée_sortie/Ne rentrez pas chez vous La mineur.pdf` — suggestions : Feuille 1!row 31 — Chant d'entrée/sortie (0.722); Feuille 1!row 32 — Chant d'entrée/sortie (0.722)
- `Chants/13 - Agneau de Dieu/Messe du frat Agneau de Dieu.pdf` — suggestions : Feuille 1!row 7 — Agneau de Dieu (0.571); Feuille 1!row 8 — Agneau de Dieu (0.45)
- `Chants/14 - Communion/Allez à Jésus eucharistie.pdf` — suggestions : Feuille 1!row 19 — Communion (0.926); Feuille 1!row 12 — Sanctus (0.52)
- `Chants/Noël/Venez mes enfants.pdf` — suggestions : Feuille 1!row 55 — Chant d'entrée/sortie (0.647)
- `Chants/01 - chant d_entrée_sortie/Je prends le relai.pdf`
- `Chants/01 - chant d_entrée_sortie/Qu_il est formidable d_aimer T67.pdf` — suggestions : Feuille 1!row 41 — Chant d'entrée/sortie (0.875)
- `Chants/01 - chant d_entrée_sortie/Allez viens (chant LJ).pdf` — suggestions : Feuille 1!row 4 — Chant d'entrée/sortie (0.6)
- `Chants/01 - chant d_entrée_sortie/BruleEnMoi.pdf` — suggestions : Feuille 1!row 9 — Chant d'entrée/sortie (0.833); Feuille 1!row 10 — Chant d'entrée/sortie (0.833)
- `Chants/14 - Communion/Dieu nous as tous appelés.pdf` — suggestions : Feuille 1!row 7 — Communion (0.96)
- `Chants/01 - chant d_entrée_sortie/Prenons le large avec Jésus.pdf` — suggestions : Feuille 1!row 37 — Chant d'entrée/sortie (0.593)
- `Chants/14 - Communion/Mangeons le pain de la vie(1).pdf` — suggestions : Feuille 1!row 9 — Communion (0.614); Feuille 1!row 8 — Prière universelle (0.529); Feuille 1!row 9 — Prière universelle (0.464)
- `Chants/09 - Sanctus/messe de la trinite sanctus accords.pdf` — suggestions : Feuille 1!row 4 — Sanctus (0.675)
- `Chants/14 - Communion/Mangeons le pain de la vie.pdf` — suggestions : Feuille 1!row 9 — Communion (0.591); Feuille 1!row 8 — Prière universelle (0.588); Feuille 1!row 9 — Prière universelle (0.462)
- `Chants/Noël/José Feliciano Feliz Navidad.pdf`
- `Chants/14 - Communion/Trouver dans ma vie ta présence.pdf` — suggestions : Feuille 1!row 13 — Communion (0.968)
- `Chants/14 - Communion/Donne-moi (Solm).pdf`
- `Chants/01 - chant d_entrée_sortie/Viens - Agapê.pdf` — suggestions : Feuille 1!row 51 — Chant d'entrée/sortie (0.455)
- `Chants/01 - chant d_entrée_sortie/Criez de joie Christ est ressuscité.pdf` — suggestions : Feuille 1!row 15 — Chant d'entrée/sortie (0.971)
- `Chants/03 - Prière pénitentielle/SeigneurToiQuiConnais.pdf` — suggestions : Feuille 1!row 8 — Prière pénitentiel (0.875)
- `Chants/01 - chant d_entrée_sortie/De notre mieux (chant rassemblement LJ 2014).pdf`
- `Chants/01 - chant d_entrée_sortie/Oser en grand (chant SG).pdf` — suggestions : Feuille 1!row 33 — Chant d'entrée/sortie (0.6)
- `Chants/01 - chant d_entrée_sortie/Au coeur de la planète (chant LJ).pdf` — suggestions : Feuille 1!row 5 — Chant d'entrée/sortie (0.71); Feuille 1!row 6 — Chant d'entrée/sortie (0.452)
- `Chants/01 - chant d_entrée_sortie/Clameurs_piano.pdf` — suggestions : Feuille 1!row 60 — Chant d'entrée/sortie (0.571); Feuille 1!row 61 — Chant d'entrée/sortie (0.571)
- `Chants/01 - chant d_entrée_sortie/En famille en peuple en église A47-97.pdf` — suggestions : Feuille 1!row 20 — Chant d'entrée/sortie (0.811)
- `Chants/05 - Psaume (voir le psaume du jour)/Psaume 91 (Hebr. 92) - Partition DC avec antienne polyphonique.pdf`
- `Chants/04 - Gloire à Dieu/Gloire à Dieu P.Richard.pdf` — suggestions : Feuille 1!row 7 — Gloire à Dieu (0.793); Feuille 1!row 5 — Gloire à Dieu (0.696); Feuille 1!row 6 — Gloire à Dieu (0.577)
- `Chants/08 - Offertoire/Les mains ouvertes devant toi, Seigneur.pdf` — suggestions : Feuille 1!row 30 — Chant d'entrée/sortie (0.5); Feuille 1!row 8 — Sanctus (0.474); Feuille 1!row 10 — Offertoire (0.474)
- `Chants/14 - Communion/Le Seigneur est ma lumiere et mon salut partition Dev 520.pdf` — suggestions : Feuille 1!row 21 — Communion (0.684)
- `Chants/07 - Prière universelle/Viens Esprit de Dieu PUSH.pdf` — suggestions : Feuille 1!row 9 — Prière universelle (0.8); Feuille 1!row 10 — Prière universelle (0.64); Feuille 1!row 8 — Agneau de Dieu (0.48)
- `Chants/09 - Sanctus/messe de la trinite sanctus.pdf` — suggestions : Feuille 1!row 4 — Sanctus (0.9); Feuille 1!row 6 — Kyrie (0.481)
- `Chants/14 - Communion/Pain des merveilles D203.pdf` — suggestions : Feuille 1!row 10 — Communion (0.792)
- `Chants/05 - Psaume (voir le psaume du jour)/Psaume 145.pdf`
- `Chants/09 - Sanctus/Sactus de Lourdes.pdf` — suggestions : Feuille 1!row 5 — Sanctus (0.944); Feuille 1!row 12 — Gloire à Dieu (0.647); Feuille 1!row 10 — Sanctus (0.471)
- `Chants/05 - Psaume (voir le psaume du jour)/Psaume 65.pdf`
- `Chants/13 - Agneau de Dieu/Agnus Dei Messe de Saint Francois Xavier.pdf` — suggestions : Feuille 1!row 12 — Agneau de Dieu (0.775); Feuille 1!row 8 — Anamnèse (0.675); Feuille 1!row 5 — Kyrie (0.6)
- `Chants/07 - Prière universelle/Accueille aux creux de tes mains.pdf` — suggestions : Feuille 1!row 4 — Prière universelle (0.969)
- `Chants/contre_vents_et_marees.pdf` — suggestions : Feuille 1!row 17 — Offertoire (1); Feuille 1!row 55 — Chant d'entrée/sortie (0.455); Feuille 1!row 11 — Communion (0.455)
- `Chants/01 - chant d_entrée_sortie/Je suis dans la joie Glorious.pdf` — suggestions : Feuille 1!row 23 — Chant d'entrée/sortie (0.45)
- `Chants/07 - Prière universelle/tu m_as montre seigneur le chemin de la vie.pdf` — suggestions : Feuille 1!row 8 — Prière universelle (0.791)
- `Chants/Noël/Jésus que ma joie demeure accords.pdf`
- `Chants/01 - chant d_entrée_sortie/Un ami pour inventer la route - Gianadda.pdf`
- `Chants/14 - Communion/Regardez l_humilité de Dieu.pdf` — suggestions : Feuille 1!row 18 — Communion (0.964); Feuille 1!row 8 — Actions de Grâce (0.481)
- `Chants/04 - Gloire à Dieu/MesseDeLaGrace-Gloria-Glorious.pdf` — suggestions : Feuille 1!row 4 — Actions de Grâce (0.5)
- `Chants/03 - Prière pénitentielle/Pardonne nous seigneur.pdf` — suggestions : Feuille 1!row 8 — Sanctus (0.5); Feuille 1!row 6 — Prière pénitentiel (0.478); Feuille 1!row 8 — Communion (0.45)
- `Chants/02 - Kyrie/Messe de Saint François Xavier.pdf` — suggestions : Feuille 1!row 12 — Agneau de Dieu (0.806); Feuille 1!row 5 — Kyrie (0.767); Feuille 1!row 8 — Anamnèse (0.767)
- `Chants/05 - Psaume (voir le psaume du jour)/psaume 136low.pdf`

## Fichiers non PDF de l’archive — non importés

- `Chants/10 - Anamnèse/Anamnèse C53-34.m4a` (787052 octets).
- `Chants/01 - chant d_entrée_sortie/comme ses enfants.m4a` (1882605 octets).
- `Chants/14 - Communion/Recevez le Christ.jpeg` (312076 octets).
- `Chants/07 - Prière universelle/tu m_as montre seigneur le chemin de la vie.docx` (10004 octets).

## Fichiers PDF au contenu identique — non fusionnés

- `Chants/14 - Communion/Mangeons le pain de la vie(1).pdf` ; `Chants/14 - Communion/Mangeons le pain de la vie.pdf`.
- `Chants/08 - Offertoire/Contre Vents et Marées.pdf` ; `Chants/contre_vents_et_marees.pdf`.

## Décision de migration

Toutes les lignes Excel prises en charge sont importées même sans partition. Seules les associations PDF exactes, non ambiguës et validées sont retenues; les suggestions floues ne sont jamais appliquées. Les partitions manquantes ou invalides restent absentes et sont recensées ci-dessus. Les doublons restent des enregistrements distincts.
