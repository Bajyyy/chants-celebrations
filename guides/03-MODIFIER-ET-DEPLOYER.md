# 3. Modifier le site à deux et le mettre à jour sur le NAS

Vous pouvez tous les deux modifier le code. **Chacun travaille sur son ordinateur avec son propre compte GitHub.** La branche commune est `finalisation-interface`. Le NAS télécharge les commits prêts à être installés.

## Une seule fois — Préparer votre ordinateur

Si le projet est déjà présent sur ton ordinateur, ouvre son dossier. Pour une première installation, lance les commandes suivantes depuis le dossier où tu veux le ranger. Connecte-toi à GitHub avec ton compte si Git le demande.

```powershell
git clone --branch finalisation-interface https://github.com/Bajyyy/chants-celebrations.git
cd chants-celebrations
npm ci
```

Pour démarrer une copie locale du site avec tes propres réglages, suis le [guide de lancement sous Windows](../README.md#lancement-sous-windows-11).

## Chaque fois que l’un de vous veut changer le code

**1. Avant de modifier quoi que ce soit, récupère les derniers changements.** Dans le dossier du projet sur ton ordinateur, lance les commandes suivantes. Si une commande échoue, lis son message avant de passer à la suivante.

```powershell
git switch finalisation-interface
git pull --ff-only origin finalisation-interface
```

**2. Modifie les fichiers sur ton ordinateur.** Puis lance les tests et regarde la liste des fichiers modifiés.

```powershell
npm test
git status --short
```

**3. Si les tests passent, enregistre et partage le changement.** Remplace le chemin d’exemple par celui de ton fichier. Si tu as modifié plusieurs fichiers, ajoute chacun par son chemin.

```powershell
git add -- chemin-du-fichier-modifie
git commit -m "Décris la modification"
git push origin finalisation-interface
```

Si le push est refusé parce que l’autre personne a publié entre-temps, récupère ses modifications avec `git pull --rebase origin finalisation-interface`, relance les tests, puis réessaie le push. Si Git signale un conflit et que tu hésites, `git rebase --abort` te ramène à l’état d’avant cette tentative. Réglez ensuite le conflit ensemble, sans forcer le push.

## Quand vous voulez publier ces changements sur le NAS

Une seule personne lance la mise à jour par déploiement. Le propriétaire du NAS peut le faire directement. Pour le faire depuis ton ordinateur, connecte-toi à son VPN, puis ouvre PowerShell et lance la commande ci-dessous avec le compte et l’adresse fournis par le propriétaire du NAS.

```powershell
ssh ton-compte@adresse-du-nas
```

Le bloc suivant se lance **sur le NAS**, dans le dossier du site. Le compte utilisé doit avoir accès à Docker, au clone du projet et à sa clé de déploiement. Adapte le chemin si le projet est ailleurs.

```sh
cd /share/Container/chants-messe &&
docker compose exec -T chants-messe node scripts/backup.js &&
git pull --ff-only origin finalisation-interface &&
docker compose config -q &&
docker compose up -d --build &&
docker compose ps
```

Cette commande crée une sauvegarde, télécharge le code et redémarre le site. Les données utilisées par le NAS restent dans le dossier persistant. Attends que le service soit `healthy`, ouvre le site et vérifie la fonctionnalité que vous venez de modifier. Si une étape échoue, le bloc s’arrête à cette étape. Consulte `docker compose logs --tail=100 chants-messe` si le conteneur ne démarre pas. [Détails sur l’accès distant et les sauvegardes](../DEPLOYMENT_QNAP.md#4-mettre-à-jour-à-distance)

## Si le changement concerne un chant, une partition ou un mot de passe

Ouvre **Administration sur le site hébergé sur le NAS**. Les modifications de ces données s’enregistrent dès que tu les valides dans le site. Pour changer la configuration du NAS, intervenez sur son fichier `.env` via SSH ou SFTP sur le VPN, puis faites `docker compose up -d` pour appliquer le nouveau réglage.
