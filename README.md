# CHRONOS — Le Musée de l’Humanité

Aventure en français avec React, Vite et Three.js. Dans le salon, le Conservateur présente la mission. Au départ, chaque visiteur rejoint une époque différente tirée au sort. Les deux dernières époques appartiennent à un avenir de fiction.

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
3. Avec deux ou quatre visiteurs connectés, l’hôte choisit **Commencer le jeu**. Les affectations aux époques sont enregistrées dans le document du salon.

Chaque joueur remet en marche quatre installations. Marchez jusqu’aux pièces, transportez-les jusqu’aux supports, reliez les prises et synchronisez les instruments. Les installations terminées restent cochées. Lorsque chaque époque est prête, l’équipe retrouve le pavillon.

L’hôte garde son onglet ouvert pendant la partie. Pour reprendre une expédition, revenir sur la même adresse, choisir son salon dans **Sauvegarde d’équipe**, puis cliquer sur **Rouvrir le salon** et partager la nouvelle invitation. Les joueurs du Grand Hall peuvent également rejoindre le salon depuis la liste des salons ouverts. Une ancienne sauvegarde d’équipe peut être importée depuis le même sélecteur.

Chaque salon dispose d’un document Yjs identifié de façon permanente. Il contient l’identité du salon, ses paramètres, l’état de la campagne, les positions par salle et les contributions attribuées aux joueurs. Chaque navigateur connecté conserve sa copie dans IndexedDB.

## Commandes

- Se déplacer avec ZQSD, WASD ou les flèches. Les flèches gauche et droite tournent la caméra. Sur ordinateur, cliquer dans la vue capture la souris. Tourner la tête en déplaçant la souris, viser une pièce et cliquer pour ouvrir sa fiche. Échap libère le pointeur et ouvre le menu. Sur écran tactile, glisser pour regarder et toucher une pièce pour l’examiner.
- Sur écran tactile, maintenir une flèche du pavé pour avancer, reculer ou se déplacer sur le côté.
- Appuyer sur E ou sur le bouton d’interaction pour examiner la salle. Les vitrines, les tiroirs et les réserves répondent aussi au toucher dans la vue 3D.
- Le plan indique la progression dans les quatre ailes du musée. Il reste disponible lorsque la 3D ne peut pas être initialisée.
- Échap ferme la fenêtre active ou met la visite en pause. Les options règlent le son, la narration française si une voix locale est disponible, et les animations.

## La mission

Une nouvelle expédition s’ouvre sur **L’appel du Conservateur**. Chaque archiviste propose son aide avant de franchir le portail vers son époque. En équipe, les répliques portent les noms des joueurs du salon. Une fois les ateliers de l’expédition terminés, **Les retrouvailles** ramènent le groupe au pavillon. Les dialogues avancent automatiquement. **Suite**, la pause et **Passer la cinématique** permettent à chacun de choisir son rythme. **Comment jouer → Voir l’introduction** permet de revoir le départ, même avec une sauvegarde en cours. La scène finale peut être revue depuis le bilan.

Le plan récapitule les étapes de chaque vitrine. Suivez le repère doré à pied, puis intervenez à portée de main avec un clic, un toucher ou la touche E. Les anneaux verts et les coches indiquent les travaux terminés. Les pièces installées restent visibles. Sur les appareils sans WebGL, le plan de déplacement conserve les distances et les interventions locales.

### Le Guide du futur

Dans les ailes de 2027–2036 et 2037–2046, **Le Guide du futur** ouvre Musée 2046. Visez un objet à portée ou ouvrez le guide depuis sa fiche pour lire son analyse. Sur le plan de déplacement, approchez-vous d’une pièce active. Sans objet ciblé, le guide affiche la liste des collections. La touche **G** ouvre le guide depuis la vue de jeu, même lorsque la souris est capturée.

Le guide nécessite une connexion. **Fermer** vous ramène à votre atelier. Échap ferme la fenêtre lorsque le focus est dans CHRONOS. Pour gérer Échap dans l’iframe, l’application hébergée doit envoyer au parent le message `{ type: 'musee2046:close' }`.

### Les archives du Conservateur

Après certaines découvertes, **Info ou intox ?** ouvre un fragment lié au thème de l’objet. Le joueur choisit si le document soutient l’affirmation, la contredit ou ne suffit pas pour conclure. La correction présente la portée du document et sa source originale. Un visiteur qui attend son équipe peut aussi ouvrir une archive dans **Progression**.

Le navigateur appelle `GET /api/curator?archive=fusion` sur le domaine du jeu. Le service combine la fiche de référence de TIME VAULT et la reformulation de son générateur de défis. Seuls les identifiants prédéfinis de l’archive, le scénario et la difficulté sont transmis. La source de référence détermine le verdict.

Le relais fonctionne avec Vite en développement et en prévisualisation. Pour une publication sur Vercel, déployer le projet depuis sa racine afin d’inclure la fonction **api/curator.js**. Sur un autre hébergement Node, monter ce gestionnaire sur **/api/curator**. Un hébergement qui sert uniquement **dist**, ainsi que l’édition HTML autonome, peuvent utiliser les quatre copies documentaires embarquées. [Documentation de TIME VAULT 2046](https://info-intox.onrender.com/docs)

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
