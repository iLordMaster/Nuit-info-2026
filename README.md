<div align="center">

# CHRONOS — Le Musée de l’Humanité

### Une aventure temporelle immersive, à vivre en solo ou en équipe.

[![Nuit de l'Info 2026](https://img.shields.io/badge/Événement-Nuit%20de%20l'Info%202026-D6A94A?style=for-the-badge)](https://www.nuitdelinfo.com/)
[![React](https://img.shields.io/badge/React- interface-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-3D-000000?style=flat-square&logo=threedotjs)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite-build-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)

<br />

<img src="public/chronos-home.webp" alt="Page d'accueil de CHRONOS — Le Musée de l'Humanité" width="100%" />

<br />

**Explorer · Restaurer · Coopérer · Voyager dans le temps**

</div>

---

## À propos

**CHRONOS — Le Musée de l’Humanité** est un jeu d’aventure en 3D réalisé dans le cadre de la **Nuit de l’Info 2026**. Le joueur est plongé dans un musée à travers quatre périodes, de 2006 à 2046. Chaque époque propose des installations à restaurer, des objets à découvrir et des défis à résoudre.

CHRONOS met l’accent sur l’exploration et la coopération : les joueurs peuvent progresser seuls ou rejoindre une expédition multijoueur fondée sur une architecture collaborative **Peer-to-Peer (P2P)**.

> Le temps vous a séparés. Explorez votre époque, réparez quatre installations pour retrouver votre équipe.

## Fonctionnalités

- **Aventure 3D** : exploration d’un musée interactif avec React et Three.js.
- **Quatre époques** : 2006–2016, 2017–2026, 2027–2036 et 2037–2046.
- **Mode solo** : progression et sauvegarde locales dans le navigateur.
- **Mode coopératif P2P** : création et partage de salons, invitations par lien ou code.
- **Synchronisation collaborative** : documents Yjs synchronisés entre les navigateurs et persistance locale avec IndexedDB.
- **Défis et installations** : déplacer des pièces, les placer sur leurs supports, connecter et synchroniser les équipements.
- **Archives du Conservateur** : mini-défis « Info ou intox ? » avec présentation des sources.
- **Guide du futur** : accès à Musée 2046 dans les deux époques futures.
- **Expérience adaptable** : commandes clavier et tactiles, avec un plan de déplacement de secours si WebGL n’est pas disponible.
- **Version portable** : génération d’un fichier HTML autonome pour jouer en solo hors connexion.

## Technologies

| Domaine | Technologies |
| --- | --- |
| Interface et application | React, JavaScript |
| Développement et build | Vite |
| Rendu 3D | Three.js |
| Collaboration et données | Yjs, IndexedDB |
| Communication entre pairs | WebRTC, Trystero, courtiers MQTT publics |
| Qualité et livraison | npm, scripts de test et de build |

## Démarrage rapide

### Prérequis

- **Node.js 22.12 ou supérieur**
- npm

### Installation

```bash
git clone <URL_DU_REPOSITORY>
cd <DOSSIER_DU_PROJET>
npm ci
npm run dev
```

Ouvrez ensuite l’adresse locale affichée par Vite dans votre navigateur.

Pour tester le jeu depuis un téléphone connecté au même réseau local, utilisez l’adresse réseau affichée par Vite.

## Jouer

### Mode solo

Deux possibilités :

1. Lancer le projet avec `npm run dev`.
2. Ouvrir `outputs/Jouer-CHRONOS.html` dans un navigateur récent pour utiliser la version portable.

La progression solo est conservée par le navigateur. Pour retrouver une sauvegarde, utilisez le même navigateur et la même adresse ou le même fichier portable.

### Mode équipe

1. Ouvrez le site CHRONOS en **HTTPS**.
2. Dans **Jouer en équipe**, saisissez votre nom puis sélectionnez **Créer un salon**.
3. Partagez le lien d’invitation avec vos coéquipiers. Ils peuvent aussi rejoindre le salon avec son code à six caractères.
4. Lorsque deux à quatre visiteurs sont connectés, l’hôte peut sélectionner **Commencer le jeu**.
5. Chaque joueur rejoint une époque et contribue à la restauration des installations. Une fois les missions terminées, l’équipe se retrouve au pavillon.

L’hôte doit garder son onglet ouvert pendant la partie. Les salons et leur progression peuvent être rouverts depuis **Sauvegarde d’équipe**, selon les données conservées dans le navigateur.

## Commandes

| Action | Commande |
| --- | --- |
| Se déplacer | `ZQSD`, `WASD` ou flèches |
| Tourner la caméra | Souris ou flèches gauche/droite |
| Examiner / interagir | `E` ou bouton d’interaction |
| Ouvrir le Guide du futur | `G` |
| Libérer le pointeur / ouvrir le menu | `Échap` |
| Sur écran tactile | Glisser pour regarder, toucher pour examiner et utiliser le pavé de déplacement |

## Architecture collaborative

Chaque salon possède un document **Yjs** identifié de manière permanente. Il conserve notamment l’identité et les paramètres du salon, l’état de la campagne, les positions par salle et les contributions des joueurs.

Chaque navigateur connecté conserve une copie locale dans **IndexedDB**. Les invitations et l’admission des joueurs passent par le Grand Hall partagé ; une fois les joueurs réunis, le document du salon est synchronisé entre pairs via **WebRTC**.

Le projet utilise des courtiers MQTT publics pour la découverte des pairs. Il est possible de configurer ses propres courtiers avant la compilation.

### Variables d’environnement

| Variable | Rôle |
| --- | --- |
| `VITE_MQTT_URLS` | Adresses `wss://` des courtiers MQTT, séparées par des virgules |
| `VITE_TURN_URL` | Adresse du serveur TURN |
| `VITE_TURN_USERNAME` | Identifiant TURN |
| `VITE_TURN_CREDENTIAL` | Identifiant secret / credential TURN |

**Attention :** les variables préfixées par `VITE_` sont intégrées au code client lors de la compilation. N’y placez pas de secrets permanents. Pour un déploiement public, privilégiez des identifiants TURN temporaires et renouvelables.

## Guide du futur et archives

Dans les époques **2027–2036** et **2037–2046**, le Guide du futur donne accès à **Musée 2046**. Il permet de consulter l’analyse d’un objet ciblé ou de parcourir les collections.

Après certaines découvertes, les archives du Conservateur proposent un défi **Info ou intox ?**. Le joueur détermine si un document confirme une affirmation, la contredit ou ne permet pas de conclure.

Le service d’archives utilise l’endpoint `GET /api/curator?archive=fusion`. Le projet inclut `api/curator.js` pour le déploiement sur Vercel ou sur un hébergement Node capable d’exposer cette route. En mode statique ou portable, les copies documentaires embarquées restent disponibles.

Documentation de TIME VAULT 2046 : https://info-intox.onrender.com/docs

## Tests et compilation

```bash
npm test
npm run build
npm run preview
npm run portable
```

- `npm test` exécute les tests du projet.
- `npm run build` génère le site de production dans `dist/`.
- `npm run preview` permet de prévisualiser la version compilée.
- `npm run portable` génère une version HTML autonome dans `outputs/`.

Pour publier le site, déployez le contenu de `dist/` sur un hébergement statique compatible HTTPS. Pour activer l’endpoint des archives sur Vercel, déployez le projet depuis sa racine afin d’inclure `api/curator.js`.

Pour servir localement le dossier compilé avec le serveur Python fourni :

```bash
python server.py --port 8766
```

## Crédits

- Three.js, React et Vite : bibliothèques open source.
- Lucide : bibliothèque d’icônes.
- Polices Barlow et Zalando Sans Expanded : licence SIL Open Font License (OFL).
- Les illustrations du musée et de ses artefacts ont été générées pour le jeu.
- La photographie du dossier M-17 correspond au cliché NASA **AS11-40-5878**, crédité à Edwin « Buzz » Aldrin.
- Les seize objets exposés proviennent des fichiers OBJ et MTL de la collection fournie dans `models.zip`.
- Les éléments architecturaux, les objets futurs et les procédures des ateliers relèvent de la fiction.

---

<div align="center">

**CHRONOS — Le Musée de l’Humanité**

Projet réalisé dans le cadre de la [Nuit de l’Info 2026](https://www.nuitdelinfo.com/).

</div>
s