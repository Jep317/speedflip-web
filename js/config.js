// Configuration : texte TOML (mêmes clés que config.toml de l'appli Windows).
//
// Les valeurs par défaut sont ci-dessous ; l'écran Réglages [V] permet de modifier le
// texte, gardé dans le navigateur (localStorage). Les clés absentes gardent leur valeur
// par défaut. Le texte n'est jamais réécrit par le programme : les commentaires restent.

import { trf } from "./langue.js";

export const CONFIG_PAR_DEFAUT = `# Configuration de l'analyseur de speedflip.
# Bouton « Valeurs par défaut » de l'écran Réglages [V] pour tout remettre à zéro.

[aide]
# Aide de première visite : présentation (4 pages) puis infobulles sur chaque écran.
# « Ne plus afficher l'aide » met false ; Paramètres › Aide pour la réactiver.
actif = true

[manette]
# Fréquence de lecture de la manette par la page (Hz). Le navigateur met à jour
# l'état de la manette ~250 fois par seconde au mieux ; lire plus souvent évite d'en rater.
frequence_hz = 1000
# Index des axes du stick gauche (Gamepad API). 0 et 1 pour presque toutes les manettes.
axe_x = 0
axe_y = 1
# Mets true si haut/bas sont inversés à l'écran.
inverser_y = false
# Chrome / Edge sous Windows ne transmettent plus la manette quand le jeu a le focus.
# Après ce nombre de secondes hors focus sans rien recevoir, un encadré l'explique
# et propose l'appli Windows ou Firefox. 0 = jamais.
alerte_focus_s = 2

[jeu]
# Réglages de Rocket League (Options > Contrôles), à recopier ici.
zone_morte_manette = 0.10
zone_morte_dodge = 0.50
sensibilite_direction = 1.0
sensibilite_aerienne = 1.0
# Forme du test de zone morte de dodge : "cercle" (amplitude du stick)
# ou "losange" (|x| + |y|). À vérifier en jeu.
forme_zone_morte_dodge = "cercle"

[speedflip]
# Diagonale idéale au 2e saut, en degrés depuis l'axe vertical (avant).
angle_ideal_min = 15
angle_ideal_max = 45
# Seuil vertical du stick pour considérer le cancel validé (Y < -seuil).
seuil_cancel_y = 0.5

[detection]
# Historique gardé avant le 1er saut, pour voir la préparation (ms).
historique_avant_ms = 500
# Délai maximal entre le 1er et le 2e appui sur Saut (ms).
fenetre_2e_saut_ms = 1250
# Durée d'enregistrement après le 2e saut (ms).
duree_apres_2e_saut_ms = 1200
# Fin anticipée si stick au neutre, sans saut ni air roll, pendant ce temps (ms).
# L'accélérateur et le boost sont ignorés (on les garde en match). 0 = désactivé.
fin_neutre_ms = 300
# Amplitude du stick sous laquelle il est considéré au neutre.
seuil_neutre = 0.2
# Un appui sur Saut jusqu'à ce délai après la fenêtre est signalé « 2e saut trop tardif » (ms).
marge_appui_tardif_ms = 750

[analyse]
# Type de flip selon |angle| : avant < avant_max, diagonale jusqu'à
# cote_min, côté jusqu'à arriere_min, arrière au-delà.
# (Entre avant_max et angle_ideal_min, c'est une diagonale « trop droite » : pénalisée au score.)
avant_max = 8
cote_min = 60
arriere_min = 120
# Tolérance hors de la zone idéale avant de passer au rouge (degrés).
angle_tolerance = 10
# 1er saut : appui court conseillé (ms).
saut1_ideal_max_ms = 100
saut1_limite_ms = 200
# Délai appui -> appui entre les deux sauts (ms).
delai_sauts_ideal_max_ms = 150
delai_sauts_limite_ms = 300
# Temps de cancel : le cancel ne prend effet qu'après ~5 ticks (40 ms).
cancel_effet_ms = 40
cancel_ideal_max_ms = 60
cancel_limite_ms = 120
# Profondeur du cancel : |Y| conseillé au plus bas.
cancel_profondeur_min = 0.8
# Côté du cancel jugé idéal : "indifferent" (les deux se font, seule la vitesse
# compte), "meme_cote" (flip à 11 h -> cancel vers 7 h) ou "inverse" (11 h -> 5 h).
# Le plein bas (6 h) est toujours accepté.
cancel_cote_ideal = "indifferent"
# Écart à 6 h en dessous duquel le cancel est « plein bas » (degrés).
plein_bas_tolerance = 15
# Flip pas vers l'avant : score plafonné (le speedflip est raté).
score_max_cote = 35
score_max_arriere = 15
# « Stick tiré vers le bas trop tôt » : le stick était en diagonale avant
# au plus ce temps avant le 2e saut (ms).
stick_trop_tot_max_ms = 250
# Avance du cancel = début de la descente du stick MOINS le 2e appui sur Saut (ms).
# Négatif = stick baissé AVANT d'appuyer (anticipation : mauvais).
# La descente commence quand Y passe sous (point haut − avance_baisse_y) pour de bon ;
# point haut = Y max depuis avance_fenetre_avant_ms avant le 2e saut jusqu'au cancel.
avance_baisse_y = 0.15
avance_fenetre_avant_ms = 300
# Si le stick n'est jamais monté au-dessus de ce Y, l'avance n'est pas mesurée.
avance_y_min = 0.3
# Vert si avance >= avance_bon_min_ms, orange jusqu'à avance_limite_ms, rouge en dessous.
# (Manette à 250 Hz : précision ~4 ms, d'où une petite marge négative en vert.)
avance_bon_min_ms = -8
avance_limite_ms = -30
# Vitesse du stick au 2e appui : chemin parcouru sur les vitesse_fenetre_ms
# précédentes, en unités de stick par seconde (1 = tout le rayon en 1 s).
vitesse_fenetre_ms = 30
vitesse_stable_max = 2.5
vitesse_mouvement_min = 6.0
# Boost : % du temps tenu pendant la tentative.
boost_pourcentage_min = 90
# Air roll : à commencer avant ce délai après le 2e saut, et à tenir au moins (ms).
air_roll_delai_max_ms = 300
air_roll_duree_min_ms = 200

[score]
# Score global (0-100) = moyenne pondérée des sous-scores (0-100 % par critère),
# puis règle du « maillon faible » (voir les facteurs plus bas).
# Poids des critères (normalisés : la somme peut être quelconque).
poids_angle = 25
poids_cancel = 25
poids_delai = 20
poids_avance = 15        # avance du cancel + stick au 2e appui
poids_boost = 10
poids_air_roll = 5
# Courbes des sous-scores : [[valeur, %], ...], interpolation linéaire entre les points,
# plate avant le premier et après le dernier.
# Angle : écart (°) hors de la zone idéale [speedflip] angle_ideal_min..max.
courbe_angle = [[0, 100], [5, 75], [10, 45], [20, 0]]
# Temps de cancel (ms après le 2e saut).
courbe_cancel = [[50, 100], [90, 40], [120, 0]]
# Délai appui -> 2e appui (ms).
# (adouci le 2026-11-26 : un 2e saut à ~365 ms reste un speedflip, juste lent)
courbe_delai = [[150, 100], [250, 80], [350, 55], [500, 0]]
# Avance du cancel (ms ; négatif = stick baissé avant l'appui).
courbe_avance = [[-60, 0], [-30, 40], [-8, 100]]
# Vitesse du stick au 2e appui (unités/s, voir [analyse] vitesse_*).
courbe_vitesse = [[2.5, 100], [6, 50], [12, 0]]
# Part du stick au 2e appui dans le critère « avance » (le reste = l'avance du cancel).
# 0 (depuis le 07/12/2026, demandé par Jérémie) : un stick encore en mouvement au 2e appui
# n'est plus pénalisé, la vitesse reste affichée à titre d'info. Seul le cancel anticipé compte.
part_vitesse = 0
# Cancel juste au seuil de validation : le sous-score du temps est multiplié par ce plancher
# (100 % à [analyse] cancel_profondeur_min).
cancel_profondeur_plancher = 0.6
# Cancel du mauvais côté (seulement si cancel_cote_ideal n'est pas "indifferent").
cancel_mauvais_cote = 0.8
# Boost : 50 % s'il est tenu au départ + 50 % selon le % du temps tenu (courbe).
courbe_boost = [[50, 0], [90, 100]]
# Air roll trop tard ou trop court (absent = 0 %).
air_roll_moyen = 0.5
# Maillon faible : la note est multipliée par ce facteur pour chaque critère orange,
# chaque critère rouge, et chaque avertissement (ex. pré-orientation trop basse).
facteur_orange = 0.9
facteur_rouge = 0.75
facteur_avertissement = 0.95
# Facteur proportionné au poids du critère : facteur ** (poids / poids le plus lourd).
# Un critère léger (air roll, poids 5) rouge coûte ×0,94 au lieu de ×0,75 ; un critère
# lourd (angle, cancel, poids 25) garde le facteur plein. false = même facteur pour tous.
maillon_selon_poids = true

[pre_orientation]
# Pré-orientation : après le 1er saut, pousser un peu le stick vers le côté OPPOSÉ au flip
# (ex. vers la droite avant un flip diagonal gauche) pour compenser la déviation du flip.
# Technique voulue : ce n'est pas une erreur. Elle est mesurée (direction, amplitude, durée).
# Pré-orientation = stick du côté opposé au flip avec |X| >= x_min, entre le 1er et le 2e saut.
x_min = 0.25
# Si elle descend sous ce Y : avertissement orange (la voiture lève le nez), pas d'échec.
y_bas = -0.3
# Après une pré-orientation, le stick doit être remonté au moins à ce Y au 2e saut ;
# sinon échec rouge « stick encore bas ».
y_diagonale_min = 0.3

[match]
# "entrainement" : tout 2e saut est une tentative.
# "match" : seuls les sauts qui ressemblent à un speedflip comptent (touche M).
mode = "entrainement"
# Pour ressembler à un speedflip : 2e saut rapide, vers l'avant, boost tenu.
delai_max_speedflip_ms = 450
angle_max_speedflip = 75
boost_requis = true
# Kickoff probable : boost + accélérateur tenus au 1er saut, et aucun saut
# pendant ce temps avant (compte à rebours) (ms). Étiquette seulement (rapport de match) :
# un kickoff ne compte que s'il remplit les mêmes critères que les autres sauts.
calme_avant_kickoff_ms = 2500
# Pour compter, il faut un essai de cancel après le 2e saut. Deux façons :
# - le stick part vers le bas (Y < -cancel_tente_y) VITE, dans cancel_tente_rapide_ms ;
# - ou il est vraiment tiré vers le bas (Y < -cancel_profond_y) dans cancel_tente_max_ms.
# Sinon c'est un flip de jeu ordinaire. Mesuré sur un match sans speedflip (2026-11-19) :
# ses 3 faux essais ne descendaient qu'à -0,34..-0,5, après 170 à 245 ms (stick ramené
# pour atterrir) ; les vrais essais partent vers le bas en moins de 110 ms et vont sous -0,77.
cancel_tente_y = 0.25
cancel_tente_rapide_ms = 150
cancel_profond_y = 0.6
cancel_tente_max_ms = 400
# Le stick doit rester sous le seuil au moins cancel_tente_maintien_ms : un stick lâché
# revient au centre et le dépasse un instant (un seul rapport, ~4 ms), ce n'est pas un
# cancel. Vrais cancels : tenus 73 à 163 ms.
cancel_tente_maintien_ms = 30
# Double saut (stick pas assez poussé au 2e saut) : il ne compte comme speedflip raté que si
# le stick allait déjà vers l'avant au 2e saut (|angle| <= angle_max_speedflip, amplitude >=
# double_saut_amplitude_min) ET s'il est ensuite vraiment tiré vers le bas (Y < -double_saut_cancel_y)
# dans les cancel_tente_max_ms. Sinon c'est un double saut de jeu (aérien…) : ignoré.
double_saut_amplitude_min = 0.25
double_saut_cancel_y = 0.5
# Essais écartés (boost pas tenu, 2e saut tardif…) : signalés avec leur raison seulement après
# ecartes_avant_message essais d'affilée pour la même raison, chacun moins de ecartes_ecart_max_ms
# après le précédent (entraînement sans le jeu avec le mode match resté actif). En vrai match, ces
# sauts sont isolés : rien n'est dit. 0 = jamais signalé.
ecartes_avant_message = 3
ecartes_ecart_max_ms = 5000

[resultat]
# Résultat probable dans le jeu, déduit du temps de cancel (ESTIMATIONS, à affiner) :
# cancel <= speedflip_cancel_max_ms -> « Speedflip » (la voiture reste à plat),
# cancel <= partiel_cancel_max_ms   -> « Speedflip partiel » (elle a déjà basculé un peu),
# au-delà ou sans cancel            -> « Flip diagonal ».
speedflip_cancel_max_ms = 80
partiel_cancel_max_ms = 150

[session]
# Score à partir duquel une tentative compte comme réussie.
seuil_reussite = 70

[sauvegarde]
# Chaque ouverture de la page enregistre ses tentatives dans le navigateur (IndexedDB),
# une session AAAA-MM-JJ_HHMMSS par ouverture : entrées brutes + analyse, écrites dès
# qu'une tentative se termine. Les images [P] sont téléchargées (PNG).
actif = true
dossier = "sessions"

[entrainement]
# Compte à rebours « 3, 2, 1, GO » (touche K, onglet Tentative) : durée de chaque temps (ms).
duree_compte_ms = 1000
# Relancer le compte à rebours tout seul après chaque tentative (ou sans tentative après
# attente_max_ms), avec cette pause entre deux (ms). K à nouveau pour arrêter.
compte_auto = true
pause_entre_kickoffs_ms = 2500
attente_max_ms = 6000
# Temps de réaction (GO -> 1er appui sur Boost, Accélérer ou Saut) : vert / orange (ms).
# Boost ou accélérateur déjà tenus au GO = « départ anticipé » (permis en jeu).
reaction_bon_ms = 250
reaction_limite_ms = 400
# Ralenti (touche R) : vitesse de lecture (0.25 = 4 fois plus lent). Au ralenti, ←/→ = pas à pas.
vitesse_ralenti = 0.25
# Objectif : N réussites d'affilée (score >= [session] seuil_reussite). 0 = pas d'objectif.
objectif_serie = 5

[affichage]
# Durée de la traînée du stick en direct (ms).
trainee_ms = 400
# Fantôme de la meilleure tentative de la série sur le cercle (touche G).
fantome = true
# Tracé du stick sur le cercle : en couleur, la phase 1er -> 2e saut (jaune) et la
# phase 2e saut -> fin du cancel (rose). Le reste (avant le 1er saut, après le
# cancel) : "pointille" (discret) ou "invisible".
trace_hors_phases = "pointille"
# Panneau de la tentative : "tuiles" (cadrans ronds en grille, par défaut depuis le 07/12/2026)
# ou "liste" (une jauge par critère avec sa correction, les critères réussis en une ligne).
panneau_tentative = "tuiles"
# Jauges du panneau de la tentative, dans cet ordre de choix (affichées du plus important au
# moins important). Critères du score : "angle", "cancel", "delai", "avance" (cancel
# anticipé), "boost", "air_roll" ; un critère décoché reparaît quand c'est lui à corriger
# d'abord. Jauges d'info (aucun point) : "saut1" (appui du 1er saut), "reaction" (réaction
# au GO, avec 3-2-1-GO), "accel" (accélérateur au départ), "vitesse" (stick au 2e appui),
# "cancel_cote" (côté du cancel).
jauges_panneau = ["angle", "cancel", "delai", "boost", "air_roll"]
# Chronologie sous le cercle (bouton Chronologie, touche J). Masquée, le cercle prend la place.
chronologie = true

[jauges]
# Jauges visuelles : anneau d'angle autour du cercle, jauges de temps à droite.
# Les zones vert / orange / rouge reprennent les seuils de [speedflip] et
# [analyse] (angle_ideal_min/max, angle_tolerance, cancel_ideal_max_ms...) :
# un seul endroit à régler, et la jauge a toujours la couleur de la mesure.
# Jauges disponibles : "cancel" (temps de cancel), "saut1" (appui du 1er saut),
# "delai" (1er appui -> 2e appui). [] = aucune.
# Grandes jauges verticales, à droite du cercle :
verticales = ["cancel"]
# Petites jauges horizontales, plus discrètes, sous les grandes :
petites = ["delai"]
# Haut des jauges verticales (ms). Au-delà, une flèche rouge le signale.
cancel_max_ms = 200
saut1_max_ms = 300
delai_max_ms = 400
# Nombre de tentatives précédentes de la série montrées en repères estompés.
historique = 10

[exercices]
# Onglet Exercices. Les stats sont séparées de la Session (exercices.json).
# Petit son après chaque essai et pour les signaux des exercices.
son = true
volume = 0.35
# Manette (Gamepad API, index visibles avec [D] vue brute) :
# bouton Back / View pour revenir au choix des exercices (8 sur une manette Xbox),
# et croix directionnelle (chapeau 0) pour naviguer dans l'écran de choix.
bouton_retour = 8
# Hors d'un exercice (onglets Tentative / Session, écran de choix des exercices), le bouton
# Back passe à l'onglet suivant, comme [Tab]. Dans un exercice, il revient d'abord au choix.
# En mode match, c'est désactivé par défaut : dans Rocket League, Back affiche le tableau des scores.
retour_change_onglet = true
retour_change_onglet_en_match = false
chapeau_navigation = 0
# Mode avancé des exercices (l'arrêt du stick sur la diagonale n'est plus exigé, seul compte
# que le flip parte dans la zone) : bouton de la manette qui l'active / le désactive
# (3 = Y sur une manette Xbox, -1 = pas de bouton). Aussi : touche [Y] ou clic sur « Mode avancé ».
# Ne mets pas ici un bouton utilisé pour Saut, Boost ou l'air roll.
bouton_mode_avance = 3
# Navigation au stick gauche sur l'écran de choix (utile si la croix n'est pas transmise,
# comme sur certaines manettes GameSir) : un coup de stick au-delà de ce seuil = une carte,
# puis retour au centre pour recommencer. Dans un exercice, le stick n'est jamais un bouton.
navigation_stick = true
seuil_navigation_stick = 0.7

[feu_vert]
# Exercice « Feu vert » : la zone diagonale idéale s'allume quand le stick y est
# posé et stable ; il faut appuyer sur Saut pendant qu'elle est allumée.
# Zone = [speedflip] angle_ideal_min..max, stick au-delà de la zone morte de dodge.
# Stable = dans la zone depuis stable_ms, en ayant bougé de moins de
# tolerance_chemin (chemin parcouru par le stick, 1 = un rayon) sur ces stable_ms.
stable_ms = 150
tolerance_chemin = 0.12
# Durée du feu vert à chaque niveau (ms). 0 = plus de signal : il faut le sentir seul
# (réussi si le stick est en zone et stable au moment de l'appui).
durees_signal_ms = [1000, 600, 400, 250, 0]
# Réussites d'affilée pour passer au niveau suivant.
reussites_pour_monter = 5

[pose_saute_tire]
# Exercice « Pose, saute, tire » : 1er saut -> stick en diagonale -> PAUSE immobile
# dans la zone -> 2e saut -> ensuite seulement tirer vers le bas (cancel).
# Pause = temps passé dans la zone idéale, immobile, entre le 1er et le 2e saut.
# Immobile = le stick reste à moins de rayon_immobile (1 = un rayon) de sa position
# actuelle. Le tremblement de la manette ne s'additionne pas.
rayon_immobile = 0.08
# Pause minimale avant le 2e saut, à chaque niveau (ms). 0 = vitesse réelle.
pauses_ms = [400, 250, 150, 80, 0]
# Réussites d'affilée pour passer au niveau suivant (pause plus courte).
reussites_pour_monter = 3
# Le cancel (stick sous -[speedflip] seuil_cancel_y) doit arriver dans ce délai après le 2e saut (ms).
# Tirer avant le 2e saut est jugé avec [analyse] avance_bon_min_ms (avance du cancel).
delai_tirer_max_ms = 400

[metronome]
# Exercice « Métronome » : 4 temps sonores (Boost, 1er saut, Flip, Tirer) à jouer en même temps.
# Intervalles entre les temps AU TEMPO RÉEL (ms) : boost -> 1er saut, 1er saut -> flip, flip -> tirer.
intervalles_ms = [400, 120, 50]
# Ralenti au départ (× les intervalles) et à la fin (1 = tempo réel), et nombre de paliers
# entre les deux (progression géométrique). On monte d'un palier après N réussites d'affilée.
ralenti_depart = 4.0
ralenti_final = 1.0
paliers = 6
reussites_pour_monter = 3
# Tolérance de chaque action autour de son temps, au tempo réel (ms) ; multipliée par le ralenti.
tolerance_ms = 30
# Pause entre deux mesures (ms) : le temps de tout relâcher.
repos_ms = 1500
# Latence du son (ms) : si tu es toujours en retard du même écart, mets cet écart ici
# (les sons seront joués plus tôt d'autant).
latence_audio_ms = 0
# Temps optionnel « pré-orientation » entre le 1er saut et le flip, à cette fraction de
# l'intervalle 1er saut -> flip. Mesuré et affiché, sans pénalité si tu ne le fais pas.
temps_pre_orientation = true
position_pre_orientation = 0.4

[calque]
# Exercice « Calque » : suivre une trajectoire idéale du stick, dessinée en fantôme.
# Tracé idéal : centre -> (pré-orientation) -> diagonale -> point d'appui (2e saut) -> cancel.
# Diagonale du flip (degrés depuis l'avant) et direction du cancel (155 = vers 7 h pour
# un flip à 11 h, même côté ; 205 = vers 5 h, côté inverse). Amplitude du tracé.
angle_flip = 30
angle_cancel = 155
amplitude = 0.95
# Ta technique : pré-orientation horizontale vers le côté opposé avant de monter (|X|).
# 0 = pas de pré-orientation dans le tracé.
pre_orientation_x = 0.5
# Écart moyen au tracé (unités de stick, 1 = un rayon) qui donne 0 pour la forme.
ecart_max = 0.35
# Le stick au 2e saut doit être à moins de cette distance du point d'appui.
tolerance_appui = 0.2
# Part de l'appui dans le score (le reste = la forme). Réussi si score >= seuil.
poids_appui = 0.3
seuil_reussite = 70
# Fin de la tentative jugée : cancel + maintien_ms, ou 2e saut + delai_max_ms sans cancel.
maintien_ms = 80
delai_max_ms = 500
`;

const CLE_STOCKAGE = "speedflip_config_toml";

/** Lecteur TOML minimal : [sections], clé = valeur (nombres, booléens, chaînes, tableaux). */
export function lireToml(texte) {
  const res = {};
  let section = res;
  texte.split(/\r?\n/).forEach((brute, i) => {
    const ligne = sansCommentaire(brute).trim();
    if (!ligne) return;
    const s = ligne.match(/^\[([A-Za-z0-9_.-]+)\]$/);
    if (s) {
      section = res;
      for (const nom of s[1].split(".")) {
        section[nom] = section[nom] || {};
        section = section[nom];
      }
      return;
    }
    const kv = ligne.match(/^([A-Za-z0-9_-]+)\s*=\s*(.+)$/);
    if (!kv) throw new Error(trf("ligne {n} : « {texte} » n'est pas compris", { n: i + 1, texte: brute.trim() }));
    try {
      section[kv[1]] = JSON.parse(kv[2]);
    } catch {
      throw new Error(trf("ligne {n} : valeur invalide pour {nom}", { n: i + 1, nom: kv[1] }));
    }
  });
  return res;
}

function sansCommentaire(ligne) {
  let dansChaine = false;
  for (let i = 0; i < ligne.length; i++) {
    const c = ligne[i];
    if (c === '"' && ligne[i - 1] !== "\\") dansChaine = !dansChaine;
    else if (c === "#" && !dansChaine) return ligne.slice(0, i);
  }
  return ligne;
}

function fusion(base, dessus) {
  const res = { ...base };
  for (const [k, v] of Object.entries(dessus)) {
    if (v && typeof v === "object" && !Array.isArray(v) && res[k] && typeof res[k] === "object" && !Array.isArray(res[k])) {
      res[k] = fusion(res[k], v);
    } else {
      res[k] = v;
    }
  }
  return res;
}

export function texteUtilisateur() {
  try {
    return localStorage.getItem(CLE_STOCKAGE);
  } catch {
    return null;
  }
}

export function sauverTexte(texte) {
  try {
    if (texte === null) localStorage.removeItem(CLE_STOCKAGE);
    else localStorage.setItem(CLE_STOCKAGE, texte);
    return true;
  } catch {
    return false;
  }
}

/** Configuration effective et éventuelle erreur de lecture (valeurs par défaut alors utilisées). */
export function charger(texte = undefined) {
  const defauts = lireToml(CONFIG_PAR_DEFAUT);
  const t = texte === undefined ? texteUtilisateur() : texte;
  if (!t) return { conf: defauts, erreur: "" };
  try {
    return { conf: fusion(defauts, lireToml(t)), erreur: "" };
  } catch (e) {
    return { conf: defauts, erreur: trf("Erreur dans la configuration : {err} — valeurs par défaut utilisées.", { err: e.message }) };
  }
}

/** Valeur écrite comme dans le fichier (lisible par lireToml). */
export function formaterValeur(v) {
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(Math.round(v * 1e6) / 1e6);
  return JSON.stringify(v).replace(/,/g, ", ");
}

/**
 * Change une seule valeur dans le texte TOML, en gardant tout le reste (commentaires, ordre).
 * La clé est ajoutée à la fin de sa section (créée si besoin) si elle n'y est pas.
 */
export function definirValeur(texte, section, cle, valeur) {
  const lignes = texte.split(/\r?\n/);
  const val = formaterValeur(valeur);
  let dans = false;
  let finSection = -1;
  for (let i = 0; i < lignes.length; i++) {
    const nette = sansCommentaire(lignes[i]).trim();
    const s = nette.match(/^\[([A-Za-z0-9_.-]+)\]$/);
    if (s) {
      if (dans) break;
      dans = s[1] === section;
      if (dans) finSection = i;
      continue;
    }
    if (!dans) continue;
    if (nette) finSection = i;
    const kv = lignes[i].match(/^(\s*)([A-Za-z0-9_-]+)(\s*=\s*)/);
    if (kv && kv[2] === cle) {
      const brute = lignes[i];
      const sansCom = sansCommentaire(brute);
      const commentaire = brute.slice(sansCom.length);
      const espace = commentaire ? (sansCom.match(/\s*$/)[0] || " ") : "";
      lignes[i] = `${kv[1]}${cle}${kv[3]}${val}${espace}${commentaire}`;
      return lignes.join("\n");
    }
  }
  if (finSection >= 0) {
    lignes.splice(finSection + 1, 0, `${cle} = ${val}`);
    return lignes.join("\n");
  }
  const fin = texte.endsWith("\n") || texte === "" ? "" : "\n";
  return `${texte}${fin}\n[${section}]\n${cle} = ${val}\n`;
}
