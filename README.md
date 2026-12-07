# Speedflip Web

Analyseur de speedflip Rocket League, dans le navigateur. Version web de l'appli Windows
(même analyse, même score, mêmes écrans : Tentative, Session, Exercices).

**Page en ligne : https://jep317.github.io/speedflip-web/**

- Rien à installer : ouvre la page dans **Chrome ou Edge**, branche la manette et appuie sur un bouton.
- **Français ou anglais** (*French or English*) : choix de la langue à la première visite, puis
  **[L]** ou menu « ⋯ › Langue » pour en changer.
- Place la page sur ton deuxième écran : elle doit rester visible pendant que tu joues.
- ⚠️ **Pendant une partie** : sous Windows, Chrome et Edge ne transmettent la manette qu'à la
  fenêtre active. Dès que Rocket League a le focus, la page ne reçoit plus rien (limite du
  navigateur depuis Chrome 117 : lecture par Windows.Gaming.Input, l'ancienne lecture XInput a
  été retirée). Sans le jeu, tout marche. Pour analyser en jouant : l'**appli Windows** (zip
  ci-dessous), qui lit la manette même en arrière-plan, ou **Firefox**, qui lit encore les
  manettes Xbox par XInput sans condition de focus. Depuis la v1.5.12-web, la page le détecte
  (rien reçu hors focus) et l'explique dans un encadré (`js/alerte_focus.js`,
  `[manette] alerte_focus_s`, 0 = jamais).
- Lecture seule de la manette (API standard du navigateur) : aucun contact avec Rocket League
  ni avec son anti-cheat, rien n'est envoyé sur Internet.
- Tes sessions, tes touches et tes réglages restent dans ton navigateur.
- Les sessions de l'appli Windows (`%APPDATA%\SpeedflipAnalyzer\sessions\*.jsonl`) peuvent être
  importées : glisse les fichiers sur la page.

**Aide de première visite** (v1.4.2-web) : après le choix de la langue, une présentation en
4 pages (animation du geste : la manette vue de dessus et le cercle de l'analyseur ;
entraînement ou match), puis une visite guidée à la première ouverture de chaque écran :
Tentative, mode Match (jouer un vrai match, puis « Fin de match »), Session, choix des
exercices et chaque exercice (une infobulle par panneau, le reste assombri). Un exercice n'a que 2
étapes : le geste du stick avec une démo animée (`js/demos_exercices.js`), puis le mode avancé
et son intérêt. Navigation à
la souris, au clavier ou à la manette (stick + A). « Ne plus afficher l'aide » coupe tout
(`[aide] actif = false`) ; **Paramètres › Aide** ou menu « ⋯ › Aide et présentation » pour la
revoir. Code : `js/aide.js`, `js/ecran_presentation.js`, `js/visite.js` (ce qui a été vu reste
dans le navigateur, clé `speedflip_aide`, `visites` par écran).

**Repères des sauts sur le cercle** (v1.4.3-web) : pastille ① blanche = position du stick au
1er saut (on voit si le stick était déjà préparé en diagonale avant de sauter), pastille ② jaune
= point de flip au 2e saut. Même forme, couleurs différentes ; la trace jaune va de ① à ②.

**Résultat d'une tentative** (v1.5.0-web) : sous la note, une jauge par critère (angle, cancel,
délai des sauts, stick au 2e saut, boost, air roll) qui montre la réussite de 0 à 100 % et vire
au vert quand c'est bon, avec la correction en quelques mots ; le critère qui coûte le plus est
en haut (« À corriger d'abord »). Deux présentations : **Tuiles** (cadrans en grille, par défaut
depuis la v1.5.8) ou **Liste** (les critères réussis repliés en une ligne) : petite icône en haut à droite du
panneau, ou Paramètres › Affichage (`[affichage] panneau_tentative`). Les mesures détaillées sont
derrière « Afficher les détails ». La **chronologie** se masque avec le
bouton Chronologie ou la touche **[J]** (`chronologie`, affichée par défaut) : le cercle prend
alors toute la hauteur. Corrections courtes : champ `court` des critères dans `js/analyse.js`.

v1.5.1-web : les critères réussis gardent une barre verte (plus fine, sans phrase) ; les
dernières tentatives de la série s'affichent en **pastilles de couleur** sous le titre du panneau
(clic = revoir celle-là, comme ←/→) à la place de la liste du bas ; « Afficher les détails » ouvre
une **fenêtre** par-dessus le panneau (Fermer ou [Échap]). Le **mouvement du stick au 2e appui
n'est plus pénalisé** (`[score] part_vitesse = 0`, formule de score 4) : seul le cancel anticipé
compte dans la jauge « Stick au 2e saut », la vitesse reste dans les détails.
v1.5.2-web : les jauges restent **toujours dans le même ordre**, du critère qui pèse le plus
dans le score au moins important (`[score] poids_*` : angle, cancel, délai, cancel anticipé,
boost, air roll) ; « À corriger d'abord » dit toujours lequel coûte le plus.
v1.5.3-web : la jauge du cancel anticipé (stick baissé avant le 2e appui) n'apparaît que quand
elle coûte des points, sous le nom « Cancel anticipé » ; sinon la mesure reste dans les détails.
v1.5.4-web : **jauges au choix** dans Paramètres › Affichage › Jauges du panneau
(`[affichage] jauges_panneau`). Critères du score : angle, cancel, délai, cancel anticipé, boost,
air roll (par défaut tous sauf le cancel anticipé ; un critère décoché reparaît quand c'est lui à
corriger d'abord). Jauges d'**info**, sans points : appui du 1er saut, réaction au GO (avec
3-2-1-GO), accélérateur au départ, stick au 2e appui, côté du cancel. Affichées du plus important
au moins important, les jauges d'info à la fin.
v1.5.7-web : dans les Paramètres, les réglages à cases (jauges du panneau, grandes et petites
jauges) ont leur libellé sur toute la largeur et les cases dessous, qui passent à la ligne.
v1.5.8-web : le panneau de la tentative s'affiche en **Tuiles** (cadrans) par défaut.
v1.5.9-web : écran des touches, le bouton A (ou tout bouton tenu quand la manette apparaît) est
de nouveau détecté pour Saut.
v1.5.10-web : le 1er appui, qui fait apparaître la manette dans Chrome, compte directement
(A = Saut du même coup).

Tout se fait à la souris : onglets et mode Entraînement / Match en haut, boutons de l'onglet
juste en dessous (revoir, ralenti, 3-2-1-GO, fantôme, objectif, fin de match…), fenêtre
**Paramètres** (roue dentée) avec recherche, appliquée en direct. Les raccourcis clavier de
l'appli Windows marchent toujours : [?] pour la liste.

Traductions : `js/traductions_en.js`, copie de `speedflip/traductions_en.json` de l'appli Windows
(mêmes clés). Les textes de la page HTML sont traduits par `js/traduction_page.js`.

Test de fréquence de la manette : https://jep317.github.io/speedflip-web/test-frequence.html

Précision : Chrome relit la manette ~250 fois par seconde au mieux (souvent 125 Hz) ; l'appli
Windows peut aller jusqu'à la fréquence réelle de la manette (~240 Hz pour une manette Xbox 360).
