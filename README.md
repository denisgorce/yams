# Yams - compteur de points

Application mobile de comptage pour le Yams / Yatzee. Fonctionne entièrement hors ligne, aucune donnée ne quitte l'appareil.

## Contenu

| Fichier | Rôle |
|---|---|
| `www/index.html` | l'application complète, un seul fichier, aucune dépendance |
| `package.json`, `capacitor.config.json` | enveloppe Capacitor pour produire l'APK |
| `.github/workflows/android.yml` | compilation automatique de l'APK par GitHub Actions |

## Obtenir l'APK

1. Créer un dépôt GitHub et y pousser **tous** les fichiers, y compris le dossier caché `.github/` (voir plus bas).
2. Chaque push lance le workflow **APK Yams** (ou le lancer à la main : onglet **Actions**, puis **Run workflow**). Le build dure environ 3 à 6 minutes.
3. Récupérer l'APK de l'une de ces deux façons :
   - **Releases** (à droite sur la page du dépôt) : release **Yams - dernier build**, fichier `Yams.apk` à télécharger directement depuis le téléphone ;
   - **Actions**, dernier run, section Artifacts : `Yams-apk` (zip contenant `Yams.apk`).
4. Sur le téléphone, autoriser l'installation depuis des sources inconnues, puis ouvrir le fichier.

Un tag `git tag v1.0 && git push --tags` publie en plus une release dédiée `v1.0`.

Si rien ne se lance : vérifier que `.github/workflows/android.yml` est bien présent dans le dépôt (le dépôt web GitHub ignore souvent les dossiers cachés lors d'un glisser-déposer) et que les Actions sont activées (Settings, Actions, General, Allow all actions).

L'APK produit est signé avec la clé de débogage : il s'installe directement mais ne peut pas être publié sur le Play Store en l'état. Cette clé est régénérée à chaque build : pour mettre à jour l'application, désinstaller l'ancienne version avant d'installer la nouvelle.

## Tester sans compiler

Ouvrir `www/index.html` dans un navigateur, sur ordinateur ou sur téléphone.

## Fonctionnalités

- 2 à 5 joueurs, ordre modifiable, tirage au sort du premier joueur
- Saisie par cellule avec valeurs proposées cohérentes, ou **mode lancer automatique** : 3 lancers, dés à garder, points calculés pour chaque case
- Décompte du bonus de section haute en permanence, écart par rapport à l'objectif
- Correction d'une case à tout moment en touchant le nom du joueur, plus annulation
- Classement vivant, record maison à battre, statistiques et fiches joueurs avec points forts et points faibles
- Expressions multilingues selon la nationalité choisie par joueur
- Veille désactivée, verrouillage en portrait, sauvegarde automatique de la partie

## Règles paramétrables

Bouton **Règles et bonus** sur l'écran d'accueil, ou menu pendant la partie.

| Réglage | Yams français | Yatzee officiel | Yatzy scandinave |
|---|---|---|---|
| Seuil du bonus | 63 | 63 | 63 |
| Points du bonus | 35 | 35 | 50 |
| Brelan et carré | dés identiques | somme des 5 dés | somme des 5 dés |
| Full | 25 | 25 | 0 |
| Petite / grande suite | 30 / 40 | 30 / 40 | 15 / 20 |
| Yams | 50 | 50 | 50 |
| Yams supplémentaire | aucun | 100 par yams | aucun |

Chaque valeur reste modifiable séparément en mode personnalisé. Les règles sont figées au démarrage d'une partie : les modifier n'affecte que la suivante.

## Modifier l'application

Tout est dans `www/index.html` : un seul bloc de style, un seul bloc de script. Après modification, vérifier la syntaxe avant de pousser.
