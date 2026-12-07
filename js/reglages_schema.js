// Description des réglages affichés dans la fenêtre Paramètres.
// Chaque champ correspond à une clé du texte de configuration ([section] cle).
// Les réglages absents d'ici restent modifiables dans « Fichier de configuration ».
//
// Types : "nombre" (curseur si min/max), "interrupteur", "choix", "cases" (liste de cases).

const JAUGES_PANNEAU = [["angle", "Angle du flip"], ["cancel", "Cancel"], ["delai", "Délai entre les sauts"],
  ["avance", "Cancel anticipé"], ["boost", "Boost"], ["air_roll", "Air roll"], ["saut1", "Appui du 1er saut (info)"],
  ["reaction", "Réaction au GO (info, avec 3-2-1-GO)"], ["accel", "Accélérateur au départ (info)"],
  ["vitesse", "Stick au 2e appui (info)"], ["cancel_cote", "Côté du cancel (info)"]];
const JAUGES = [["cancel", "Temps de cancel"], ["saut1", "Appui du 1er saut"], ["delai", "Délai entre les sauts"]];

export const CATEGORIES = [
  {
    id: "langue", titre: "Langue", icone: "globe",
    intro: "Langue de toute l'interface : analyse, conseils, exercices, menus. Language of the whole interface.",
    groupes: [
      {
        titre: "Langue · Language", champs: [
          { type: "langue", libelle: "Langue de l'interface", aide: "S'applique tout de suite. Aussi : touche L, ou menu « ⋯ › Langue »." },
        ],
      },
    ],
  },
  {
    id: "aide", titre: "Aide", icone: "aide",
    intro: "Présentation au premier lancement (4 pages), puis infobulles à la première ouverture de chaque écran et du mode Match.",
    groupes: [
      {
        titre: "Aide de première visite", champs: [
          { s: "aide", k: "actif", type: "interrupteur", libelle: "Afficher l'aide (présentation et infobulles)", aide: "Désactivée par « Ne plus afficher l'aide ». Réactivée ici, la présentation et les infobulles reviennent." },
          { type: "action", action: "revoir_aide", libelle: "Revoir la présentation", aide: "L'écran d'accueil avec l'animation du geste, puis la visite des panneaux. Aussi dans le menu « ⋯ ».", bouton: "Lancer maintenant" },
        ],
      },
    ],
  },
  {
    id: "manette", titre: "Manette", icone: "manette",
    intro: "La page lit la manette en lecture seule : rien n'est envoyé au jeu.",
    groupes: [
      {
        titre: "Touches", champs: [
          { type: "action", action: "touches", libelle: "Touches de la manette", aide: "Indique quel bouton sert à Saut, Boost, Accélérer, Air roll…", bouton: "Assigner les touches…" },
          { type: "action", action: "vue_brute", libelle: "Vue brute (diagnostic)", aide: "Affiche les axes et boutons tels que le navigateur les voit, avec leur numéro.", bouton: "Afficher / masquer" },
        ],
      },
      {
        titre: "Stick gauche", champs: [
          { s: "manette", k: "inverser_y", type: "interrupteur", libelle: "Inverser haut / bas", aide: "Si le stick monte quand tu le pousses vers le bas." },
          { s: "manette", k: "axe_x", type: "nombre", libelle: "Axe horizontal", aide: "Numéro de l'axe (vue brute). 0 sur presque toutes les manettes.", min: 0, max: 9, pas: 1, libre: true },
          { s: "manette", k: "axe_y", type: "nombre", libelle: "Axe vertical", aide: "1 sur presque toutes les manettes.", min: 0, max: 9, pas: 1, libre: true },
        ],
      },
      {
        titre: "Pendant que tu joues", champs: [
          { s: "manette", k: "alerte_focus_s", type: "nombre", libelle: "Alerte « manette bloquée par le jeu »", aide: "Chrome et Edge ne transmettent plus la manette quand Rocket League a le focus. Après ce délai sans rien recevoir, un encadré l'explique. 0 = jamais.", min: 0, max: 30, pas: 1, unite: "s" },
        ],
      },
      {
        titre: "Navigation à la manette", champs: [
          { s: "exercices", k: "bouton_retour", type: "nombre", libelle: "Bouton Retour", aide: "Back / View (8 sur une manette Xbox). Revient au choix des exercices.", min: -1, max: 20, pas: 1, libre: true },
          { s: "exercices", k: "retour_change_onglet", type: "interrupteur", libelle: "Retour change d'onglet", aide: "Hors exercice, le bouton Retour passe à l'onglet suivant." },
          { s: "exercices", k: "retour_change_onglet_en_match", type: "interrupteur", libelle: "… aussi en mode match", aide: "Désactivé par défaut : en jeu, Back affiche le tableau des scores." },
          { s: "exercices", k: "bouton_mode_avance", type: "nombre", libelle: "Bouton du mode avancé", aide: "3 = Y sur une manette Xbox, −1 = aucun.", min: -1, max: 20, pas: 1, libre: true },
          { s: "exercices", k: "navigation_stick", type: "interrupteur", libelle: "Choisir l'exercice au stick", aide: "Utile si la croix n'est pas transmise (certaines manettes GameSir)." },
        ],
      },
    ],
  },
  {
    id: "jeu", titre: "Rocket League", icone: "voiture",
    intro: "Recopie ici tes réglages du jeu (Options › Contrôles) : l'analyse en dépend.",
    groupes: [
      {
        titre: "Contrôles du jeu", champs: [
          { s: "jeu", k: "zone_morte_manette", type: "nombre", libelle: "Zone morte de la manette", min: 0, max: 0.5, pas: 0.01 },
          { s: "jeu", k: "zone_morte_dodge", type: "nombre", libelle: "Zone morte du dodge", aide: "Le flip part dans une direction seulement au-delà de cette amplitude.", min: 0, max: 1, pas: 0.01 },
          { s: "jeu", k: "sensibilite_direction", type: "nombre", libelle: "Sensibilité de direction", min: 0.1, max: 10, pas: 0.1 },
          { s: "jeu", k: "sensibilite_aerienne", type: "nombre", libelle: "Sensibilité aérienne", min: 0.1, max: 10, pas: 0.1 },
          { s: "jeu", k: "forme_zone_morte_dodge", type: "choix", libelle: "Forme de la zone morte du dodge", options: [["cercle", "Cercle (amplitude du stick)"], ["losange", "Losange (|x| + |y|)"]] },
        ],
      },
    ],
  },
  {
    id: "objectifs", titre: "Objectifs du speedflip", icone: "cible",
    intro: "Ce que l'analyse considère comme « bien ». Les tentatives de la série en cours sont réévaluées dès que tu changes une valeur.",
    groupes: [
      {
        titre: "Angle du flip", champs: [
          { s: "speedflip", k: "angle_ideal_min", type: "nombre", libelle: "Diagonale idéale, minimum", aide: "Degrés depuis l'avant (axe vertical).", min: 0, max: 90, pas: 1, unite: "°" },
          { s: "speedflip", k: "angle_ideal_max", type: "nombre", libelle: "Diagonale idéale, maximum", min: 0, max: 90, pas: 1, unite: "°" },
          { s: "analyse", k: "angle_tolerance", type: "nombre", libelle: "Tolérance avant le rouge", aide: "Écart accepté hors de la zone idéale (orange).", min: 0, max: 45, pas: 1, unite: "°" },
        ],
      },
      {
        titre: "Cancel", champs: [
          { s: "speedflip", k: "seuil_cancel_y", type: "nombre", libelle: "Seuil de validation du cancel", aide: "Le cancel compte quand le stick passe sous −seuil.", min: 0.1, max: 1, pas: 0.05 },
          { s: "analyse", k: "cancel_ideal_max_ms", type: "nombre", libelle: "Cancel idéal, au plus", aide: "Temps après le 2e saut (vert en dessous).", min: 20, max: 200, pas: 5, unite: "ms" },
          { s: "analyse", k: "cancel_limite_ms", type: "nombre", libelle: "Cancel limite", aide: "Orange jusqu'ici, rouge au-delà.", min: 40, max: 300, pas: 5, unite: "ms" },
          { s: "analyse", k: "cancel_profondeur_min", type: "nombre", libelle: "Profondeur conseillée", aide: "|Y| du stick au plus bas.", min: 0.3, max: 1, pas: 0.05 },
          { s: "analyse", k: "cancel_cote_ideal", type: "choix", libelle: "Côté du cancel", options: [["indifferent", "Indifférent (seule la vitesse compte)"], ["meme_cote", "Même côté (11 h → 7 h)"], ["inverse", "Côté inverse (11 h → 5 h)"]] },
        ],
      },
      {
        titre: "Sauts", champs: [
          { s: "analyse", k: "saut1_ideal_max_ms", type: "nombre", libelle: "1er saut : appui idéal, au plus", min: 20, max: 300, pas: 5, unite: "ms" },
          { s: "analyse", k: "saut1_limite_ms", type: "nombre", libelle: "1er saut : appui limite", min: 50, max: 500, pas: 5, unite: "ms" },
          { s: "analyse", k: "delai_sauts_ideal_max_ms", type: "nombre", libelle: "Délai entre les sauts : idéal", min: 50, max: 400, pas: 5, unite: "ms" },
          { s: "analyse", k: "delai_sauts_limite_ms", type: "nombre", libelle: "Délai entre les sauts : limite", min: 100, max: 600, pas: 5, unite: "ms" },
        ],
      },
      {
        titre: "Réussite", champs: [
          { s: "session", k: "seuil_reussite", type: "nombre", libelle: "Score de réussite", aide: "Une tentative compte comme réussie à partir de ce score.", min: 0, max: 100, pas: 1, unite: "/100" },
          { s: "resultat", k: "speedflip_cancel_max_ms", type: "nombre", libelle: "« Speedflip » si cancel ≤", aide: "Estimation du résultat en jeu (la voiture reste à plat).", min: 20, max: 200, pas: 5, unite: "ms" },
          { s: "resultat", k: "partiel_cancel_max_ms", type: "nombre", libelle: "« Partiel » si cancel ≤", min: 50, max: 300, pas: 5, unite: "ms" },
        ],
      },
    ],
  },
  {
    id: "score", titre: "Calcul du score", icone: "balance",
    intro: "Importance de chaque critère dans la note sur 100. Seules les proportions comptent.",
    groupes: [
      {
        titre: "Poids des critères", champs: [
          { s: "score", k: "poids_angle", type: "nombre", libelle: "Angle", min: 0, max: 50, pas: 1 },
          { s: "score", k: "poids_cancel", type: "nombre", libelle: "Cancel", min: 0, max: 50, pas: 1 },
          { s: "score", k: "poids_delai", type: "nombre", libelle: "Délai entre les sauts", min: 0, max: 50, pas: 1 },
          { s: "score", k: "poids_avance", type: "nombre", libelle: "Avance du cancel", min: 0, max: 50, pas: 1 },
          { s: "score", k: "poids_boost", type: "nombre", libelle: "Boost", min: 0, max: 50, pas: 1 },
          { s: "score", k: "poids_air_roll", type: "nombre", libelle: "Air roll", min: 0, max: 50, pas: 1 },
        ],
      },
      {
        titre: "Maillon faible", champs: [
          { s: "score", k: "facteur_orange", type: "nombre", libelle: "Pénalité par critère orange", aide: "La note est multipliée par ce facteur.", min: 0.5, max: 1, pas: 0.01, unite: "×" },
          { s: "score", k: "facteur_rouge", type: "nombre", libelle: "Pénalité par critère rouge", min: 0.3, max: 1, pas: 0.01, unite: "×" },
          { s: "score", k: "facteur_avertissement", type: "nombre", libelle: "Pénalité par avertissement", min: 0.5, max: 1, pas: 0.01, unite: "×" },
          { s: "score", k: "maillon_selon_poids", type: "interrupteur", libelle: "Pénalité selon le poids du critère", aide: "Un critère léger (air roll) coûte moins qu'un critère lourd (angle)." },
        ],
      },
    ],
  },
  {
    id: "detection", titre: "Détection et match", icone: "radar",
    groupes: [
      {
        titre: "Mode au démarrage", champs: [
          { s: "match", k: "mode", type: "choix", libelle: "Mode par défaut", aide: "Le bouton Entraînement / Match de la barre change le mode à tout moment.", options: [["entrainement", "Entraînement : tout 2e saut est une tentative"], ["match", "Match : seuls les speedflips comptent"]] },
        ],
      },
      {
        titre: "En mode match, un saut compte si…", champs: [
          { s: "match", k: "delai_max_speedflip_ms", type: "nombre", libelle: "2e saut au plus tard", min: 150, max: 1000, pas: 10, unite: "ms" },
          { s: "match", k: "angle_max_speedflip", type: "nombre", libelle: "Angle maximal vers l'avant", min: 20, max: 120, pas: 1, unite: "°" },
          { s: "match", k: "boost_requis", type: "interrupteur", libelle: "Boost tenu obligatoire" },
          { s: "match", k: "calme_avant_kickoff_ms", type: "nombre", libelle: "Calme avant un kickoff", aide: "Aucun saut pendant ce temps avant (compte à rebours du jeu).", min: 500, max: 6000, pas: 100, unite: "ms" },
        ],
      },
      {
        titre: "Enregistrement d'une tentative", champs: [
          { s: "detection", k: "fenetre_2e_saut_ms", type: "nombre", libelle: "Délai max entre les deux sauts", min: 300, max: 3000, pas: 50, unite: "ms" },
          { s: "detection", k: "duree_apres_2e_saut_ms", type: "nombre", libelle: "Enregistrement après le 2e saut", min: 300, max: 3000, pas: 50, unite: "ms" },
          { s: "detection", k: "fin_neutre_ms", type: "nombre", libelle: "Fin anticipée, stick au neutre", aide: "0 = désactivé.", min: 0, max: 1000, pas: 10, unite: "ms" },
        ],
      },
    ],
  },
  {
    id: "entrainement", titre: "Entraînement", icone: "chrono",
    groupes: [
      {
        titre: "Compte à rebours 3-2-1-GO", champs: [
          { s: "entrainement", k: "duree_compte_ms", type: "nombre", libelle: "Durée de chaque temps", min: 300, max: 2000, pas: 50, unite: "ms" },
          { s: "entrainement", k: "compte_auto", type: "interrupteur", libelle: "Relancer tout seul", aide: "Un nouveau compte après chaque tentative." },
          { s: "entrainement", k: "pause_entre_kickoffs_ms", type: "nombre", libelle: "Pause entre deux kickoffs", min: 500, max: 10000, pas: 100, unite: "ms" },
          { s: "entrainement", k: "attente_max_ms", type: "nombre", libelle: "Relance sans tentative après", min: 2000, max: 20000, pas: 500, unite: "ms" },
          { s: "entrainement", k: "reaction_bon_ms", type: "nombre", libelle: "Bonne réaction au GO", min: 100, max: 600, pas: 10, unite: "ms" },
          { s: "entrainement", k: "reaction_limite_ms", type: "nombre", libelle: "Réaction limite", min: 150, max: 1000, pas: 10, unite: "ms" },
        ],
      },
      {
        titre: "Série", champs: [
          { s: "entrainement", k: "objectif_serie", type: "nombre", libelle: "Objectif : réussites d'affilée", aide: "0 = pas d'objectif.", min: 0, max: 20, pas: 1 },
          { s: "entrainement", k: "vitesse_ralenti", type: "choix", libelle: "Vitesse du ralenti", options: [[0.1, "×0,1 (10 fois plus lent)"], [0.25, "×0,25 (4 fois plus lent)"], [0.5, "×0,5 (2 fois plus lent)"]] },
        ],
      },
    ],
  },
  {
    id: "affichage", titre: "Affichage", icone: "oeil",
    groupes: [
      {
        titre: "Cercle du stick", champs: [
          { s: "affichage", k: "trainee_ms", type: "nombre", libelle: "Traînée du stick en direct", min: 0, max: 1500, pas: 50, unite: "ms" },
          { s: "affichage", k: "fantome", type: "interrupteur", libelle: "Fantôme de la meilleure tentative", aide: "État au démarrage ; le bouton Fantôme de la barre le change à tout moment." },
          { s: "affichage", k: "trace_hors_phases", type: "choix", libelle: "Tracé hors des phases du flip", options: [["pointille", "Pointillé discret"], ["invisible", "Invisible"]] },
          { s: "jauges", k: "historique", type: "nombre", libelle: "Tentatives précédentes en repère", min: 0, max: 30, pas: 1 },
        ],
      },
      {
        titre: "Résultat d'une tentative", champs: [
          { s: "affichage", k: "panneau_tentative", type: "choix", libelle: "Présentation du résultat", aide: "Aussi avec la petite icône en haut à droite du panneau.", options: [["tuiles", "Tuiles (cadrans en grille)"], ["liste", "Liste (une jauge par ligne)"]] },
          { s: "affichage", k: "jauges_panneau", type: "cases", libelle: "Jauges du panneau", aide: "Toujours affichées du plus important au moins important. Un critère décoché reparaît quand c'est lui à corriger d'abord. Les jauges « info » ne comptent pas dans la note.", options: JAUGES_PANNEAU },
          { s: "affichage", k: "chronologie", type: "interrupteur", libelle: "Chronologie", aide: "Sous le cercle. Masquée, le cercle prend toute la hauteur. Aussi : bouton Chronologie, touche J." },
        ],
      },
      {
        titre: "Jauges", champs: [
          { s: "jauges", k: "verticales", type: "cases", libelle: "Grandes jauges (à droite du cercle)", options: JAUGES },
          { s: "jauges", k: "petites", type: "cases", libelle: "Petites jauges (en dessous)", options: JAUGES },
          { s: "jauges", k: "cancel_max_ms", type: "nombre", libelle: "Haut de la jauge de cancel", min: 100, max: 500, pas: 10, unite: "ms" },
          { s: "jauges", k: "saut1_max_ms", type: "nombre", libelle: "Haut de la jauge du 1er saut", min: 100, max: 600, pas: 10, unite: "ms" },
          { s: "jauges", k: "delai_max_ms", type: "nombre", libelle: "Haut de la jauge de délai", min: 100, max: 800, pas: 10, unite: "ms" },
        ],
      },
    ],
  },
  {
    id: "exercices", titre: "Son et exercices", icone: "son",
    groupes: [
      {
        titre: "Son", champs: [
          { s: "exercices", k: "son", type: "interrupteur", libelle: "Sons activés", aide: "Petit son après chaque essai et pour les signaux des exercices." },
          { s: "exercices", k: "volume", type: "nombre", libelle: "Volume", min: 0, max: 1, pas: 0.05, pourcent: true },
          { s: "metronome", k: "latence_audio_ms", type: "nombre", libelle: "Latence du son (métronome)", aide: "Si tu es toujours en retard du même écart, mets cet écart ici.", min: 0, max: 300, pas: 5, unite: "ms" },
        ],
      },
      {
        titre: "Progression", champs: [
          { s: "feu_vert", k: "reussites_pour_monter", type: "nombre", libelle: "Feu vert : réussites pour monter", min: 1, max: 20, pas: 1 },
          { s: "pose_saute_tire", k: "reussites_pour_monter", type: "nombre", libelle: "Pose, saute, tire : réussites pour monter", min: 1, max: 20, pas: 1 },
          { s: "metronome", k: "reussites_pour_monter", type: "nombre", libelle: "Métronome : réussites pour monter", min: 1, max: 20, pas: 1 },
          { s: "metronome", k: "temps_pre_orientation", type: "interrupteur", libelle: "Métronome : temps de pré-orientation" },
          { s: "calque", k: "seuil_reussite", type: "nombre", libelle: "Calque : score de réussite", min: 0, max: 100, pas: 1, unite: "/100" },
        ],
      },
    ],
  },
  {
    id: "donnees", titre: "Données", icone: "disque",
    intro: "Tout reste dans ce navigateur : rien n'est envoyé sur Internet.",
    groupes: [
      {
        titre: "Sessions", champs: [
          { s: "sauvegarde", k: "actif", type: "interrupteur", libelle: "Enregistrer les tentatives", aide: "Une session par ouverture de la page, consultable dans Session › Historique." },
          { type: "action", action: "importer", libelle: "Sessions de l'appli Windows", aide: "Fichiers .jsonl du dossier %APPDATA%\\SpeedflipAnalyzer\\sessions (glisser-déposer marche aussi).", bouton: "Importer…" },
          { type: "action", action: "historique", libelle: "Historique des sessions", bouton: "Ouvrir" },
        ],
      },
      {
        titre: "Réglages", champs: [
          { type: "action", action: "defaut", libelle: "Tous les réglages", aide: "Remet toutes les valeurs d'origine (touches de la manette et sessions conservées).", bouton: "Valeurs par défaut", danger: true },
        ],
      },
    ],
  },
  {
    id: "avance", titre: "Fichier de configuration", icone: "code",
    intro: "Tous les réglages, y compris ceux qui ne sont pas dans les autres catégories (courbes de score, exercices…). Mêmes clés que config.toml de l'appli Windows.",
    texte: true,
  },
];
