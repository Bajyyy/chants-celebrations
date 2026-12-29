# 1. Ce que tu dois partager

Ce guide est pour toi, le propriétaire du dépôt GitHub. Commence ici, puis laisse ton collaborateur suivre le guide d’installation.

## Donne-lui le droit de modifier le dépôt

1. Demande-lui son nom d’utilisateur GitHub.
2. Ouvre les [réglages d’accès du dépôt](https://github.com/Bajyyy/chants-celebrations/settings/access).
3. Dans **Collaborators**, clique sur **Add people**, sélectionne son compte et envoie l’invitation.
4. Demande-lui de l’accepter avec son propre compte GitHub. Son accès de collaborateur lui permet de cloner le dépôt sur son ordinateur et d’y pousser ses modifications. [Droits des collaborateurs GitHub](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/repository-access-and-collaboration/permission-levels-for-a-personal-account-repository)

## Envoie-lui ce message

> Je t’ai invité sur le dépôt GitHub `Bajyyy/chants-celebrations`. Accepte l’invitation avec ton compte. La branche de travail est `finalisation-interface`.
>
> Sur le NAS, suis d’abord le guide d’installation jusqu’à la création de la clé SSH. Envoie-moi la clé publique, celle du fichier qui se termine par `.pub`. Je te préviens quand elle est ajoutée à GitHub pour que tu puisses continuer.
>
> Pour modifier le code depuis ton ordinateur et publier une mise à jour, suis le guide de travail à deux.

Joins ces trois liens au message.

- [Dépôt GitHub](https://github.com/Bajyyy/chants-celebrations)
- [Guide d’installation sur le NAS](https://github.com/Bajyyy/chants-celebrations/blob/finalisation-interface/guides/02-INSTALLER-SUR-LE-NAS.md)
- [Guide de travail à deux](https://github.com/Bajyyy/chants-celebrations/blob/finalisation-interface/guides/03-MODIFIER-ET-DEPLOYER.md)

Si la personne reprend la responsabilité du site, joins aussi le [guide de passation](00-PASSATION.md) et complète avec elle la liste des accès, de l’hébergement et des sauvegardes.

Si l’adresse HTTPS du futur site est déjà choisie, communique-la aussi. Si tu veux reprendre les ajouts faits directement sur Render, télécharge une sauvegarde dans **Administration → Sécurité et sauvegardes**, puis transmets cette archive par un moyen privé. Le dépôt fournit déjà la bibliothèque de référence et ses PDF.

Les clés privées, jetons GitHub, mots de passe et fichiers `.env` restent chez la personne ou la machine qui les utilise. Si le mot de passe correspondant à l’ancienne empreinte administrateur présente dans l’historique Git est encore utilisé sur un autre site, change-le avant d’accorder l’accès.

## Ajoute la clé publique que le NAS te renvoie

1. Ouvre les [clés de déploiement du dépôt](https://github.com/Bajyyy/chants-celebrations/settings/keys) et clique sur **Add deploy key**.
2. Dans **Title**, écris `NAS Chants & Célébrations`.
3. Dans **Key**, colle la ligne publique complète qui commence par `ssh-ed25519`.
4. Laisse **Allow write access** décoché, puis clique sur **Add key**. La clé du NAS permet de télécharger le projet. Ton collaborateur utilise son invitation personnelle et son propre compte pour écrire dans le dépôt. [Clés de déploiement GitHub](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys)
5. Préviens-le qu’il peut reprendre le guide d’installation au téléchargement du dépôt.
