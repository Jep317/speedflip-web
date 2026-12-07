// Numéro de version, affiché dans le titre et en bas à droite de la page.
// Version web : suit l'appli Windows avec le suffixe « web ». 1.4.0 = aide de première visite
// (présentation + infobulles), faite d'abord sur le web ; l'appli Windows la recevra en 1.4.0.
// 1.4.1 = infobulles sur Session, Exercices et chaque exercice, avec démos.
// 1.4.2 = mode Match expliqué (page de présentation, infobulles, visite à son 1er usage).
// 1.4.3 = repères des sauts sur le cercle : pastille ① blanche (1er saut) et ② jaune (2e saut).
// 1.5.0 = panneau de la tentative clarifié : une jauge de réussite par critère (verte quand
// c'est bon) avec sa correction en quelques mots, présentation Liste ou Tuiles, mesures
// détaillées repliées ; chronologie masquable (bouton, touche J).
// 1.5.1 = barres vertes aussi pour les critères réussis, pastilles des dernières tentatives
// (clic = revoir), détails dans une fenêtre par-dessus le panneau ; le mouvement du stick au
// 2e appui ne coûte plus de points ([score] part_vitesse = 0, FORMULE_SCORE 4).

// 1.5.2 = jauges toujours dans le même ordre, du critère le plus important au moins important.

// 1.5.3 = jauge « avance » cachée quand elle est bonne (elle reste dans les détails) ; quand le
// stick est baissé avant le 2e appui, elle apparaît sous le nom « Cancel anticipé ».

// 1.5.4 = jauges du panneau au choix (Paramètres › Affichage), dont 5 jauges d'info sans points.

// 1.5.5 = écran de choix de la langue proposé seulement à la 1re visite (comme l'aide et les
// touches) ; ensuite [L], menu « ⋯ › Langue » ou Paramètres › Langue.

// 1.5.6 = mode Match : les essais écartés (boost pas tenu…) sont signalés avec leur raison
// après 3 d'affilée, et le panneau vide le rappelle (« Pour t'entraîner sans le jeu… »).

// 1.5.7 = Paramètres : les réglages à cases (Jauges du panneau…) mettent le libellé sur toute la
// largeur et les cases dessous, à la ligne si besoin (le libellé était écrasé, un mot par ligne).

// 1.5.8 = panneau de la tentative en Tuiles (cadrans) par défaut, au lieu de Liste (demandé).

// 1.5.9 = écran des touches : un bouton tenu au moment où le repos est pris (souvent A, qui fait
// apparaître la manette dans Chrome ou qui a fermé l'écran précédent) est de nouveau détecté une
// fois relâché (A n'était jamais pris pour Saut, B l'était à sa place).

// 1.5.10 = écran des touches : l'appui qui fait apparaître la manette dans Chrome compte
// directement (A = Saut du même coup, plus besoin d'appuyer deux fois). L'appui qui ferme la
// langue ou la présentation, lui, ne compte toujours pas.

// 1.5.11 = visite d'un exercice réduite à 2 étapes (demandé) : le stick avec la démo, puis le
// mode avancé. Consigne, repères, retour et compteurs n'ont plus d'infobulle.

// 1.5.12 = Chrome / Edge sous Windows ne transmettent plus la manette quand Rocket League a le
// focus (lecture Windows.Gaming.Input depuis Chrome 117, XInput retiré) : la page le constate
// (rien reçu hors focus) et l'explique dans un encadré, avec l'appli Windows ou Firefox pour
// jouer en même temps ; pastille « Bloquée par le jeu ». [manette] alerte_focus_s (0 = jamais).

export const VERSION = "1.5.12-web";

export function versionComplete() {
  return `v${VERSION}`;
}
