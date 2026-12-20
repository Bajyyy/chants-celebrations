# État du projet

L’application permet de consulter les chants et leurs ressources, de préparer et partager une messe, d’exporter les partitions et les paroles, et d’administrer la bibliothèque et les règles liturgiques. Les procédures de lancement, de sauvegarde et de déploiement figurent dans le [README](README.md).

## Bibliothèque de référence

- La bibliothèque livrée contient 251 fiches historiques. Après application des migrations, 202 contiennent les paroles et 49 proposent un lien pour les consulter. Un crédit est renseigné sur 249 fiches.
- Les deux crédits historiques encore à identifier concernent « Pardonne-nous Seigneur, nous sommes tes enfants » et « Notre Père, nous te supplions humblement ».
- 226 fichiers PDF locaux sont associés à 249 fiches historiques. Les deux autres fiches gardent leur lien de partition d’origine.
- 201 références SOS Messe complètent le catalogue. La préparation place le psaume du jour en tête selon la date et le cycle liturgique. Les références externes peuvent être intégrées au ZIP sous forme de raccourcis.
- Les changements éditoriaux courants se font dans l’administration. Les notes de sonorisation se règlent dans [src/churches.js](src/churches.js).

## Repères

- [Carte du projet](ARCHITECTURE.md)
- [Journal des modifications](CHANGELOG.md)
- [Cahier des charges d’origine](Cahier_des_charges.md)
- [Déploiement QNAP](DEPLOYMENT_QNAP.md)
