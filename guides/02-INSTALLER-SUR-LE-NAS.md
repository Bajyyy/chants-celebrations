# 2. Installer le site sur le NAS

Ce guide est pour la personne qui installe le site. Les blocs de commandes de ce fichier se lancent **dans le terminal du NAS**.

## Avant de commencer

- Le NAS doit être en **Linux amd64**, comme le QNAP TS-464.
- Sur QNAP, installez **Container Station**. Vérifiez que vous avez accès à Git, Docker Compose et au terminal du NAS avec le compte qui fera les mises à jour.
- Choisissez le dossier où installer le site et convenez de son adresse HTTPS avec le propriétaire du projet. Les commandes ci-dessous utilisent `/share/Container` comme exemple. Remplacez-le si votre partage porte un autre nom.

Pour vérifier l’architecture et les outils, lancez sur le NAS les commandes suivantes. L’architecture attendue est `x86_64`.

```sh
uname -m
git --version
docker compose version
```

## Étape 1 — Créez la clé du NAS

Sur le NAS, lancez ces commandes une seule fois. Si une clé existe déjà à cet emplacement, conservez-la et lisez simplement son fichier `.pub`. Gardez le fichier sans `.pub` sur le NAS. Avec une phrase secrète, SSH pourra vous la demander lors des téléchargements.

```sh
mkdir -p "$HOME/.ssh"
chmod 700 "$HOME/.ssh"
ssh-keygen -t ed25519 -C "chants-celebrations-nas" -f "$HOME/.ssh/chants-celebrations-deploy"
cat "$HOME/.ssh/chants-celebrations-deploy.pub"
```

Envoyez au propriétaire du dépôt la ligne qui commence par `ssh-ed25519`. Attendez qu’il confirme l’ajout de la clé à GitHub.

## Étape 2 — Téléchargez le projet

Lancez les commandes ci-dessous avec le **même compte NAS** que celui qui a créé la clé. Lors de la première connexion, comparez l’empreinte affichée à celle publiée par GitHub avant de l’accepter. [Empreintes SSH de GitHub](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints)

```sh
cd /share/Container &&
git clone --branch finalisation-interface \
  -c "core.sshCommand=ssh -i $HOME/.ssh/chants-celebrations-deploy -o IdentitiesOnly=yes" \
  git@github.com:Bajyyy/chants-celebrations.git chants-messe &&
cd chants-messe
```

## Étape 3 — Réglez les accès et l’adresse du site

```sh
umask 077
cp -n .env.example .env
openssl rand -hex 48
```

Ouvrez le fichier `.env` dans le dossier `chants-messe`, avec un éditeur de texte sur le NAS. Complétez ces réglages.

| Ligne dans `.env` | Valeur à mettre |
| --- | --- |
| `NODE_ENV=` | `production` |
| `SESSION_SECRET=` | Le texte aléatoire affiché par la commande OpenSSL ci-dessus. |
| `ADMIN_PASSWORD=` | Un nouveau mot de passe d’au moins 12 caractères pour l’administration du site. |
| `SITE_PASSWORD=` | Un mot de passe différent, d’au moins 8 caractères, pour ouvrir le site. |
| `PUBLIC_URL=` | L’adresse HTTPS réelle du site, sans chemin après le nom de domaine. |
| `NAS_RUNTIME_DIR=` | Le chemin où seront gardées les données, par exemple `/share/Container/chants-messe-instance`. Retirez le `#` en début de ligne pour l’activer. |

Dans le proxy inverse du NAS, associez l’adresse HTTPS du site à `http://127.0.0.1:3000`. Utilisez un certificat valable pour ce nom et conservez les en-têtes `Host` et `X-Forwarded-Proto: https`. Si le port hôte 3000 est déjà pris, changez `NAS_PORT` dans `.env` et utilisez le même port dans la cible du proxy. [Guide détaillé du NAS](../DEPLOYMENT_QNAP.md)

## Étape 4 — Démarrez et vérifiez

Toujours dans le dossier `chants-messe`, lancez ce bloc.

```sh
docker compose config -q &&
docker compose up -d --build &&
docker compose ps
```

1. Attendez l’état `healthy`. Relancez `docker compose ps` si l’état est encore `starting`.
2. Dans le navigateur, ouvrez votre adresse HTTPS suivie de `/api/health`. La réponse attendue est `{"ok":true}`.
3. Ouvrez la page d’accueil, saisissez `SITE_PASSWORD`, recherchez un chant et ouvrez sa partition.
4. Ouvrez **Administration** et saisissez `ADMIN_PASSWORD`.

Le premier démarrage copie la bibliothèque du dépôt dans le dossier persistant. Si vous avez reçu une sauvegarde de Render et souhaitez reprendre son contenu, suivez la procédure de restauration. La restauration remplace les données de l’instance NAS et récupère les comptes présents dans l’archive. [Sauvegarder et restaurer](../DEPLOYMENT_QNAP.md#5-sauvegarder-et-restaurer)

En cas d’erreur, lancez `docker compose logs --tail=100 chants-messe` et communiquez le message d’erreur à l’autre personne. Pour les mises à jour suivantes, utilisez le [guide de travail à deux](03-MODIFIER-ET-DEPLOYER.md).
