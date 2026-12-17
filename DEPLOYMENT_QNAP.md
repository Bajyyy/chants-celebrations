# Installer et maintenir Chants & Célébrations sur un NAS

Le projet fonctionne avec Docker Compose sur Linux amd64. Sur un QNAP TS-464, installez Container Station. Il faut aussi Git sur la machine qui récupère le dépôt, un dossier persistant sur le NAS et une adresse HTTPS pour le site. [Caractéristiques du TS-464](https://www.qnap.com/en-us/product/ts-464/specs/hardware)

## 1. Donner accès au dépôt GitHub

Pour donner au collaborateur un accès GitHub personnel, ouvrez **Settings → Collaborators → Add people** dans le dépôt. Sur un dépôt privé détenu par un compte personnel, une invitation donne également le droit de pousser des modifications. Pour un NAS qui doit seulement télécharger les mises à jour, ajoutez plutôt sa clé SSH publique dans **Settings → Deploy keys → Add deploy key** et laissez **Allow write access** décoché. La clé privée reste sur le NAS. Vérifiez l’empreinte SSH de GitHub lors de la première connexion. [Inviter un collaborateur](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/repository-access-and-collaboration/inviting-collaborators-to-a-personal-repository) · [Clés de déploiement](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys) · [Empreintes SSH de GitHub](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints)

Avec une clé SSH GitHub configurée sur le NAS, ouvrez un terminal et placez-vous dans le partage dédié à l’application. Sur QNAP, `/share/Container` est un exemple de chemin à adapter à l’installation.

```sh
cd /share/Container
git clone --branch finalisation-interface git@github.com:Bajyyy/chants-celebrations.git chants-messe
cd chants-messe
```

Le clone contient la base initiale, les paroles et les PDF du dépôt. Les changements effectués depuis l’administration d’une instance Render sont enregistrés sur cette instance. Pour les reprendre, téléchargez sa sauvegarde complète et restaurez-la sur le NAS.

La base historique du dépôt contient une empreinte d’un ancien mot de passe administrateur. Les accès du NAS repartent de mots de passe propres à l’installation. Si l’ancien mot de passe est encore utilisé sur une autre instance, changez-le avant d’accorder l’accès au dépôt.

## 2. Configurer Docker et HTTPS

Créez le fichier local de configuration une seule fois.

```sh
umask 077
cp -n .env.example .env
openssl rand -hex 48
```

Ouvrez `.env` et renseignez ces paramètres.

| Paramètre | Valeur |
| --- | --- |
| `NODE_ENV` | `production` |
| `SESSION_SECRET` | Résultat privé de la commande OpenSSL ci-dessus. |
| `ADMIN_PASSWORD` | Mot de passe administrateur du site, 12 caractères minimum. |
| `SITE_PASSWORD` | Mot de passe d’accès général, distinct, 8 caractères minimum. |
| `PUBLIC_URL` | Adresse HTTPS réelle du site, sans chemin. |
| `NAS_RUNTIME_DIR` | Chemin absolu vers un dossier persistant distinct du clone, par exemple `/share/Container/chants-messe-instance`. Par défaut, Compose utilise `.nas-runtime/` dans le clone. |
| `NAS_BIND_ADDRESS` et `NAS_PORT` | Adresse et port d’écoute sur le NAS. Les valeurs par défaut `127.0.0.1` et `3000` conviennent à un proxy installé sur le NAS. |
| `YOUTUBE_API_KEY` | Facultative. Clé de YouTube Data API v3 pour la recherche de vidéos. |

Configurez le proxy inverse du NAS pour relayer l’adresse HTTPS de `PUBLIC_URL` vers `http://127.0.0.1:3000`. Adaptez le port si vous avez changé `NAS_PORT`. Utilisez un certificat valide et conservez `Host` et `X-Forwarded-Proto: https`. Le réglage par défaut de `TRUST_PROXY` correspond à un proxy amont. Pour un proxy installé sur une autre machine, liez le port à l’adresse LAN du NAS et limitez l’accès au port à ce proxy.

## 3. Démarrer et vérifier

Depuis le clone sur le NAS, avec Docker Compose disponible dans le terminal, lancez les commandes suivantes.

```sh
docker compose config -q
docker compose up -d --build
docker compose ps
docker compose logs --tail=100 chants-messe
```

Au premier démarrage, le conteneur copie la base et les partitions dans `NAS_RUNTIME_DIR`. Il ouvre ensuite le site avec les mots de passe renseignés dans `.env`. Quand le conteneur affiche `healthy`, ouvrez `/api/health` à l’adresse HTTPS du site. La réponse attendue est `{"ok":true}`. Connectez-vous, ouvrez une partition et vérifiez l’accès à l’administration.

| Dans le dossier `NAS_RUNTIME_DIR` | Contenu |
| --- | --- |
| `instance/data/application.sqlite` | Chants, paroles, règles et préparations. |
| `instance/storage/` | Partitions PDF. |
| `backups/` | Archives de sauvegarde. |

Les redémarrages et mises à jour réutilisent ces dossiers. Pour une ancienne installation Compose qui utilisait les dossiers `data/` et `storage/` du clone, faites une sauvegarde avec l’ancienne version, arrêtez le service et restaurez l’archive dans la nouvelle disposition ci-dessous.

## 4. Mettre à jour à distance

Le propriétaire du NAS peut vous donner un accès VPN à son réseau et un accès SSH avec un compte dédié. Sur QTS 5.2, SSH et SFTP sont réservés aux administrateurs du NAS. Ce niveau d’accès permet d’agir au-delà du dossier du site. Pour limiter l’accès aux opérations sur l’application, le propriétaire peut exécuter les commandes de déploiement depuis son propre compte. L’accès SSH se fait via le VPN. [SSH et SFTP sur QTS](https://docs.qnap.com/operating-system/qts/5.2.x/en-us/configuring-ssh-connections-928DF42B.html) · [Accès distant avec QVPN](https://www.qnap.com/en-us/how-to/faq/article/how-do-i-securely-access-my-nas-using-qvpn-from-the-internet)

Pour le code, travaillez sur votre ordinateur et poussez les commits sur `finalisation-interface`. Une fois connecté au VPN, ouvrez une session depuis PowerShell avec `ssh votre-compte@adresse-du-nas`. Sur le NAS, exécutez ces commandes dans le clone.

```sh
cd /share/Container/chants-messe
docker compose exec -T chants-messe node scripts/backup.js &&
git pull --ff-only origin finalisation-interface &&
docker compose config -q &&
docker compose up -d --build &&
docker compose ps
```

Gardez les secrets dans `.env`. Pour intervenir directement sur des fichiers du NAS, activez SFTP dans QTS et utilisez un client SFTP via le VPN. Les changements de code faits sur le NAS créent une divergence que le prochain téléchargement peut refuser. Pour les chants et les PDF, passez par l’administration du site. Pour un changement direct de la base ou des fichiers persistants, faites une sauvegarde et arrêtez le service avant d’intervenir.

## 5. Sauvegarder et restaurer

Pour créer une archive complète pendant que l’application tourne, utilisez l’administration du site ou la commande `docker compose exec -T chants-messe node scripts/backup.js`. Conservez une copie de l’archive hors du NAS.

Pour restaurer, placez l’archive dans le dossier `backups/` de `NAS_RUNTIME_DIR`. Cette opération remplace la base et le stockage par ceux de l’archive. Lancez une première fois le service si le NAS vient d’être installé, puis exécutez les commandes suivantes depuis le clone.

```sh
docker compose stop chants-messe &&
docker compose run --rm --no-deps chants-messe node scripts/restore.js /var/lib/chants-messe/backups/NOM-DE-L-ARCHIVE.zip &&
docker compose up -d
```

Le script vérifie l’archive et sauvegarde les données résidentes avant le remplacement. Une restauration récupère également les comptes enregistrés dans l’archive. Les mots de passe des comptes déjà initialisés se changent dans l’administration du site. Après le redémarrage, vérifiez la connexion, la bibliothèque et l’ouverture d’une partition.
