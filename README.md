# Happy Games

L’accueil propose Happy Timer (parcours et classements existants), Happy Quiz (136 questions, deux barèmes) et Happy Dilemmes (7 modèles, jusqu’à 4 roues). Les parties peuvent être relancées sans quota. Les jeux sur un seul appareil fonctionnent depuis l’APK et la PWA après mise en cache.

## Nouveautés de la version 3.0

Dans chaque nouveau jeu, « Proposer trois surnoms » utilise le générateur animal et adjectif de Happy Timer. Toucher une proposition ajoute un joueur sur l’appareil ou remplit le pseudo du salon. La saisie libre reste disponible. Les classements des parcours ne changent pas.

**Happy Paris** se joue sur un appareil ou dans un salon Wi-Fi. Le premier choix engage le joueur. Après les votes, la roue dévoile la contrepartie commune. Le serveur filtre le résultat avant le dépouillement, mais l’appareil hôte prépare le tirage. Jouer entre amis de confiance. Ajouter au moins deux conséquences dans l’éditeur de dilemmes pour créer un pari. Aucun argent réel.

**Happy Fortune et Happy Stories** se jouent sur un appareil, seul ou à tour de rôle. Les roues numérotées peuvent être lancées ensemble ou séparément. Consulter « Secteurs » pour lire leur légende. Les scénarios fournis dans www/packs/adventures.json se dupliquent dans l’atelier. Les parties et profils de joueurs ne sont pas sauvegardés. Les compteurs de cet appareil, le nom du mouton et les créations sont conservés dans le navigateur.

**Atelier des aventures**. Créer une fortune avec 1 à 4 roues de 2 à 12 valeurs. Pour une histoire, insérer les valeurs dans les scènes avec {0} à {3}. Ajouter les scènes avant les choix. Chaque choix mène à une scène ultérieure et peut rapporter ou retirer des points. La première roue peut débloquer un choix conditionnel. Conserver une issue sans condition. Une scène sans choix termine le récit. L’aperçu utilise la première valeur de chaque roue. Export et import par copie du texte JSON, indépendamment des packs de dilemmes.

### Choisir une série de quiz

Choisir un thème ou Mix & Match, puis 10 questions ou Partie libre. Mix & Match répartit les tirages entre tous les thèmes disponibles puis mélange leur ordre. Une série Mix & Match de dix couvre les sept thèmes, culture générale comprise. Les séries de dix sont sans doublon et se terminent automatiquement avec la correction de la dernière question. En partie libre, le paquet est remélangé une fois épuisé. Pour déclarer un thème, ajouter sa liste dans party.json et sa description à themes dans engine.js. Le champ prompt active la roue des indices.

### Jouer entre amis

Sur un appareil, saisir un prénom par ligne, ou laisser vide pour jouer seul. Les joueurs se passent le téléphone entre les votes.

Sur plusieurs appareils, télécharger le dépôt, extraire le ZIP sur le PC et lancer Happy-Games.cmd sous Windows ou `node server.cjs` avec Node 20 ou plus récent. Sur un réseau privé de confiance, ouvrir dans chaque navigateur l’adresse HTTP du PC indiquée dans la console (port 8787 par défaut). Le premier joueur choisit le jeu, entre son pseudo et crée un salon. Les autres rejoignent avec le code à six caractères ou le lien avant de commencer. GitHub Pages et l’APK seuls ne fournissent pas ce serveur. Ne pas exposer ce serveur HTTP sur Internet.

Garder les onglets ouverts. Une actualisation perd la session. Si un joueur se déconnecte, l’hôte peut voter puis clore la manche. Les salons sont en mémoire et expirent après deux heures sans requête ou à l’arrêt du serveur. Le bilan reste accessible aux participants tant que le serveur tourne.

### Deux classements de dilemmes

Dès trois suffrages, +1 Mouton à chaque membre de la majorité et +1 Bizarre aux autres votants. Une égalité ou une abstention ne rapporte rien. Les deux palmarès récompensent tous les premiers ex æquo au bilan. À deux, le jeu affiche le pourcentage d’accords sur les manches où les deux ont voté. Le salon transmet les totaux de chaque choix, sans les votes nominatifs. Les scores finaux peuvent permettre de déduire des choix.

### Créer un modèle

Dans Mes packs, saisir la question et les deux propositions. Exemple pour la question « Pour {0}, accepterais-tu de {1} pendant {2} ? » avec les choix Oui et Non, remplir les roues 0 à 2 avec des montants, des actions et des durées. Une ligne par valeur, par exemple « un château|3 » pour un poids de 3. Conserver les roues vides pour une carte fixe. Les modèles personnalisés restent dans le navigateur. Copier le JSON pour les partager et le coller sur un autre appareil pour les importer. Les modèles fournis et les quiz sont dans www/packs/party.json. Tests avec `node --test party.test.cjs`.

# Happy Timer


Des défis chronométrés, seul ou à deux, organisés en **packs d'épreuves**.
Disponible en **APK Android** et en **application web (PWA)** pour iPhone et tout navigateur.

Le premier pack disponible est un pack d'escalade (pistes de la salle Hapik SQY), mais le
concept est ouvert : un pack peut contenir n'importe quelle série d'épreuves à faire au
chrono — parcours d'obstacles, défis en plein air, chasse au trésor... À terme, l'idée est
de permettre à une communauté de créer et partager ses propres packs.

## Le jeu

1. Choisis ton **pack d'épreuves** (🎒 en bas de l'accueil).
2. Choisis ton activité : **course solo** ou **Versus 1 contre 1** (écran partagé, chacun son chrono).
3. Crée ton personnage : un **surnom** rigolo (animal + adjectif) et un **niveau** :
   - 🐣 **Facile** : 2 épreuves « jusqu'en haut », le reste « jusqu'au marqueur »
   - 💪 **Normal** : tout « jusqu'en haut »
   - 🔥 **Difficile** : prises imposées des pancartes, niveau intermédiaire, **points** à gagner
   - 🤘 **Expert** : les prises imposées les plus dures, un max de **points**
4. Pour chaque épreuve, un **indice** s'affiche. Le chrono tourne : trouve l'épreuve,
   accomplis l'objectif, puis reviens **toucher l'écran**. Bouton 🙈 « Je trouve pas ! » si
   besoin (c'est compté !), pause ⏸ possible.
5. À la fin : temps total au **classement** (par pack), détail épreuve par épreuve.

## Version web (iPhone, iPad, navigateur)

L'application est déployée automatiquement sur GitHub Pages :

**https://badjams.github.io/HappikTimer/**

Sur iPhone : ouvrir le lien dans **Safari** → bouton Partager → **« Sur l'écran d'accueil »**.
L'app s'installe comme une vraie application (plein écran, icône, fonctionne hors-ligne) et les
scores sont conservés durablement. Chaque appareil a son propre classement : utiliser
l'export/import JSON du mode admin (⚙️) pour transférer des scores entre appareils.

## Télécharger l'APK

L'APK est compilé automatiquement par GitHub Actions :

- Onglet **Actions** → dernier run **Build APK** → artifact `happy-time-apk`
- Ou dans **Releases** (pour les builds de la branche `main`)

Sur le téléphone : autoriser l'installation d'applications de sources inconnues, puis ouvrir `happy-time.apk`.

## Développement

Application web (HTML/CSS/JS dans `www/`) enveloppée avec [Capacitor](https://capacitorjs.com).

```bash
npm install
npx cap sync android
cd android && ./gradlew assembleDebug
```

Le classement est stocké localement sur l'appareil (localStorage).

### Ajouter un pack d'épreuves

Les packs sont des fichiers JSON dans `www/packs/` :

1. Créer `www/packs/monpack.json` : `{ "id": "monpack", "name": "Mon pack", "routes": [...] }`
   — chaque épreuve a un `name`, un `clue` (indice), et en option `noMarker` (pas de marqueur)
   et `variants` (déclinaisons du mode Expert : `[{ "pts": 5, "txt": "uniquement les prises bleues" }]`,
   la plus dure en premier).
2. L'ajouter à la liste `www/packs/index.json`.
3. L'ajouter aux `ASSETS` de `www/sw.js` pour qu'il soit disponible hors-ligne.

### Temps forts du Quiz et des Dilemmes

Le bilan reprend la question et les choix tirés, avec leurs effectifs. L’accord retient la plus grande proportion de votes pour un choix seul en tête. La division retient la répartition la plus équilibrée sur toutes les options (indice de Gini-Simpson normalisé). Le temps de réflexion est la moyenne des durées entre l’affichage des choix et le vote sur chaque appareil, hors animation et passage de main. Les abstentions sont ignorées. Il faut deux réponses en groupe. En solo, seul le temps est comparé. En cas d’égalité, le jeu affiche la première manche et le nombre de manches ex æquo. Seuls les trois résultats agrégés sont conservés pour le bilan de la partie.

### Famille « Trouve le… »

Choisir « Tous les “Trouve le…” » pour une série mêlant les six thèmes à roue, ou sélectionner uniquement le jeu, le film, le personnage historique, l’époque, l’expression ou la série. Chaque thème propose 20 indices. En dix questions, les six thèmes apparaissent au moins une fois et au plus deux. La partie libre épuise les 120 indices avant de remélanger.

Les répliques de films sont des reformulations inventées. Les personnages se présentent à la première personne. Les données de www/packs/party.json suivent le format [indice, bonne réponse, alternative 1, alternative 2, alternative 3]. Dans www/engine.js, family: 'find' inclut un thème dans cette famille. L’hôte mélange les choix une seule fois pour tout le salon.

### Barème du quiz

Classique (un point par bonne réponse) ou Contre-la-montre (10, 15, 20 ou 30 secondes par question). Une réponse correcte rapporte les millisecondes restantes, une erreur ou une expiration rapporte zéro. Chaque navigateur mesure le temps depuis l’affichage des propositions, hors tirage et passage de main. Le serveur calcule les points à partir de cette durée déclarée par l’appareil, pour un usage entre amis sur réseau de confiance. Garder les onglets actifs. Si un joueur se déconnecte ou que son navigateur est suspendu, l’hôte peut clore le vote après sa propre réponse.
