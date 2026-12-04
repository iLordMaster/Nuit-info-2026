# CHRONOS — Le Musée de l’Humanité

Aventure d’exploration et d’énigmes en français, en solo ou en équipe de deux à quatre sur Internet. Le jeu utilise React, Vite et Three.js. Une nouvelle équipe se retrouve dans le pavillon des inventions de 2046. Le Conservateur ouvre la fracture temporelle et chaque place conduit à une époque différente. Les quatre périodes restent accessibles par le portail. Les deux dernières appartiennent à un avenir de fiction.

## Jouer

Ouvrir **outputs/Jouer-CHRONOS.html** dans un navigateur récent pour jouer en solo, même hors connexion. La sauvegarde dépend du navigateur et de l’emplacement du fichier. Pour conserver la progression d’une visite à l’autre, garder la même adresse ou le même fichier.

Pour développer ou jouer avec le serveur Vite, utiliser Node.js 22.12 ou plus récent, puis lancer depuis la racine du projet :

```sh
npm ci
npm run dev
```

Ouvrir l’adresse locale affichée. Pour essayer le jeu sur un téléphone du même réseau, ouvrir sur le téléphone l’adresse réseau indiquée par Vite.

## Jouer en équipe

1. Ouvrir le site CHRONOS en HTTPS. Dans **Jouer en équipe**, saisir son nom et choisir **Créer un salon**.
2. Partager le lien d’invitation. Chaque ami l’ouvre dans son navigateur, saisit son nom et choisit **Rejoindre le salon**. Il est aussi possible d’ouvrir le site du jeu et de saisir le code du salon à six caractères.
3. Avec deux ou quatre visiteurs connectés, l’hôte peut choisir **Lancer l’expédition**. Les places libres restent accessibles en cours de partie. Le bouton **Équipe** indique où sont les autres visiteurs.

Chacun se déplace librement. Deux visiteurs qui explorent la même époque peuvent se voir dans le musée en 3D. Les vitrines, les objets, le journal et le score sont communs. Un joueur peut trouver un objet et un autre le réceptionner dans son époque.

L’hôte garde son onglet ouvert pendant la partie. Pour reprendre une expédition, revenir sur la même adresse, choisir son salon dans **Sauvegarde d’équipe**, puis cliquer sur **Rouvrir le salon** et partager la nouvelle invitation. Les joueurs du Grand Hall peuvent également rejoindre le salon depuis la liste des salons ouverts. Une ancienne sauvegarde d’équipe peut être importée depuis le même sélecteur.

Chaque salon dispose d’un document Yjs identifié de façon permanente. Il contient l’identité du salon, ses paramètres, l’état de la campagne, les positions par salle et les contributions attribuées aux joueurs. Chaque navigateur connecté conserve sa copie dans IndexedDB. **Télécharger le document du salon** exporte son contenu en JSON.

## Commandes

- Se déplacer avec ZQSD, WASD ou les flèches. Les flèches gauche et droite tournent la caméra. Sur ordinateur, cliquer dans la vue capture la souris. Tourner la tête en déplaçant la souris, viser une pièce et cliquer pour ouvrir son atelier. Échap libère le pointeur et ouvre le menu. Sur écran tactile, glisser pour regarder et toucher une pièce pour l’examiner.
- Sur écran tactile, maintenir une flèche du pavé pour avancer, reculer ou se déplacer sur le côté.
- Appuyer sur E ou sur le bouton d’interaction pour examiner la salle. Les vitrines, les tiroirs et les réserves répondent aussi au toucher dans la vue 3D.
- Le plan propose une navigation directe entre les quatre ailes du musée. Il reste disponible lorsque la 3D ne peut pas être initialisée.
- Échap ferme la fenêtre active ou met la visite en pause. Les options règlent le son, la narration française si une voix locale est disponible, les animations et la difficulté.

## La mission

1. Examiner le noyau temporel du hall de 2046 et rencontrer le Conservateur.
2. Dans chaque salle, ouvrir le tiroir documentaire, réparer le mécanisme et authentifier son cartel. Les ateliers comprennent des séquences à assembler, des réglages, des photographies à redresser et des labyrinthes.
3. Fouiller les réserves. Les huit objets déplacés peuvent être récupérés avant toute restauration. Lire la marque, choisir la destination dans l’inventaire, récupérer le colis dans le musée destinataire et l’installer dans la vitrine.
4. Confronter l’archive suspecte de chaque époque à son document de contrôle. Seize expositions et quatre anomalies ouvrent la dernière vitrine et le bilan.
5. Les quatre sceaux cachés ouvrent l’atelier d’origine. Une enquête photographique annexe, *Le Dernier Témoin*, est aussi accessible dans les archives.

Le journal et la progression sont enregistrés dans le stockage local du navigateur. En solo, le temps de mission exclut les pauses, les transits et le temps passé dans un onglet masqué. En équipe, le chronomètre est commun et continue pendant qu’un visiteur consulte un menu. Le mode découverte supprime les pénalités. Le score final inclut un bonus de rapidité et les objets facultatifs.

## Compiler et vérifier

```sh
npm test
npm run build
npm run preview
npm run portable
```

Le dossier **dist** contient le site statique prêt à servir. La commande **portable** rassemble le même jeu React compilé par Vite et toutes ses ressources dans un seul fichier HTML. Tous les visuels, polices, modèles de scènes et sons du jeu principal fonctionnent localement.

Pour déployer le multijoueur, publier le dossier **dist** sur un hébergement statique HTTPS. Le serveur Python peut également servir **dist** pour le jeu solo avec `python server.py --port 8766`. Le scanner du dossier M-17 utilise l’index de références intégré au navigateur, y compris dans l’édition portable.

## Structure

- **src/main.jsx** gère les sessions solo et coopératives, les préférences, la navigation et les transitions.
- **src/coop/rooms.js** reprend en JavaScript l’identité stable, la description du salon et le stockage IndexedDB par document de **D-branchez-le-serveur-**.
- **src/coop/session.js** reprend l’annonce d’identité et la synchronisation par vecteur d’état du projet d’origine. Une copie déjà enregistrée reçoit les changements manquants à la connexion et vérifie sa mise à jour toutes les 30 secondes. Les contributions identifient le visiteur dont l’action a validé une restauration ou une anomalie. L’hôte valide les actions pour que chaque mission rapporte une seule récompense.
- **src/coop/transport.js** gère les invitations et les places via le Grand Hall partagé.
- **src/World.jsx** et **src/gallery.js** relient la scène Three.js au cycle de vie de React.
- **src/data.js** et **src/progress.js** définissent les expositions, les objets, les conditions de validation et la sauvegarde.
- **src/Exhibitions.jsx**, **src/Puzzles.jsx** et **src/Bonus.jsx** contiennent les interactions de jeu.
- **chronos/art** rassemble les illustrations, les textures et les polices locales.

## Crédits

Trois dimensions avec Three.js (MIT). Interface React (MIT), Vite (MIT), icônes Lucide (ISC). Polices Barlow et Zalando Sans Expanded sous licence OFL. Les illustrations du musée et de ses artefacts ont été générées pour le jeu. La photographie du dossier M-17 est le cliché AS11-40-5878 de la NASA, crédité à Edwin « Buzz » Aldrin. Les fiches historiques proposent leurs références. L’architecture, les objets futurs et les procédures des ateliers relèvent de la fiction.

Le navigateur utilise les deux courtiers MQTT publics du projet d’origine pour découvrir les pairs. Les invitations et les admissions transitent par le Grand Hall, puis le document de chaque salon circule par WebRTC. Le lien d’invitation reprend l’adresse publique du site. Pour utiliser vos propres courtiers, définir VITE_MQTT_URLS (adresses wss séparées par des virgules) avant la compilation.

Pour les joueurs derrière des réseaux qui bloquent la connexion directe, configurer VITE_TURN_URL, VITE_TURN_USERNAME et VITE_TURN_CREDENTIAL avant la compilation. Vite inclut ces valeurs dans le client distribué. Pour une exploitation publique, prévoir un mécanisme de renouvellement des identifiants TURN temporaires.

Les seize objets exposés proviennent des fichiers OBJ et MTL de la collection fournie dans models.zip.
