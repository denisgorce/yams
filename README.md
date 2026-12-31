# Yams - compteur de points

Application Android de comptage pour le Yams / Yatzee, 2 à 5 joueurs. Fonctionne entièrement hors ligne, aucune donnée ne quitte le téléphone.


## Contenu

| Fichier | Rôle |
|---|---|
| `www/logic.js` | règles et calculs du jeu (scores, bonus, classement, statistiques), sans interface |
| `www/app.js` | écrans et interactions |
| `www/style.css`, `www/index.html` | présentation, pensée pour un écran de téléphone en portrait |
| `package.json`, `capacitor.config.json` | enveloppe Capacitor qui produit l'APK |
| `.github/workflows/android.yml` | compilation automatique de l'APK par GitHub Actions |
| `test/` | tests automatiques (facultatifs pour compiler l'APK) |

## Obtenir l'APK

1. Créer un dépôt GitHub et y pousser **tous** les fichiers, y compris le dossier caché `.github/` (le glisser-déposer de l'interface web l'ignore souvent : préférer `git push`).
2. Chaque push lance le workflow **APK Yams** (ou **Actions**, puis **Run workflow**). Compter 3 à 6 minutes.
3. Récupérer l'APK :
   - dans **Releases** (colonne de droite du dépôt) : release **Yams - dernier build**, fichier `Yams.apk` ;
   - ou dans **Actions**, dernier run, section Artifacts : `Yams-apk` (zip).
4. Sur le téléphone, autoriser l'installation depuis des sources inconnues, puis ouvrir le fichier.

Un tag `git tag v2.0 && git push --tags` publie en plus une release `v2.0`.

Réglages GitHub nécessaires : **Settings, Actions, General** : actions autorisées, et sous « Workflow permissions », *Read and write permissions*.

L'APK est signé avec la clé de débogage, régénérée à chaque build : il s'installe directement, mais pour passer à une nouvelle version il faut d'abord désinstaller l'ancienne. Il ne peut pas être publié sur le Play Store en l'état.

## Fonctionnalités

- 2 à 5 joueurs, ordre modifiable, tirage au sort du premier joueur
- Saisie par case avec valeurs proposées cohérentes, ou **lancer automatique** : 3 lancers, dés à garder, points calculés pour chaque case, meilleure case mise en évidence
- Décompte permanent du bonus de la section haute et écart par rapport à l'objectif
- Correction d'une case à tout moment (toucher le nom du joueur), annulation du dernier coup
- Classement en direct avec flèches de progression, annonce des dépassements, record maison à battre
- Statistiques et fiches joueurs : moyenne, record, taux de bonus, points forts et faibles
- Exemple animé de chaque combinaison de la section basse
- Écran toujours allumé, portrait verrouillé, sauvegarde automatique de la partie
- Bouton Retour du téléphone : ferme la fenêtre ouverte
- Sans son

## Règles paramétrables

Bouton **Règles et bonus** (écran d'accueil ou menu). Les règles sont figées au démarrage d'une partie.

| Réglage | Yams français | Yatzee officiel | Yatzy scandinave |
|---|---|---|---|
| Seuil du bonus | 63 | 63 | 63 |
| Points du bonus | 35 | 35 | 50 |
| Brelan et carré | dés identiques | somme des 5 dés | somme des 5 dés |
| Full | 25 | 25 | 0 |
| Petite / grande suite | 30 / 40 | 30 / 40 | 15 / 20 |
| Yams | 50 | 50 | 50 |
| Yams supplémentaire | aucun | 100 par yams | aucun |

Chaque valeur reste modifiable séparément en mode personnalisé.

## Tester sans compiler

- Ouvrir `www/index.html` dans un navigateur, sur ordinateur ou téléphone.
- Tests automatiques : `node test/logic.test.js` (règles de score, aucune installation). Pour les tests d'interface : `cd test && npm install && node ui.test.js` (parties complètes simulées, une centaine de secondes).

## Modifier l'application

Les règles du jeu sont dans `www/logic.js`, l'affichage dans `www/app.js` et `www/style.css`. Après une modification de `logic.js`, relancer `node test/logic.test.js` : le workflow GitHub le fait aussi avant de compiler.
