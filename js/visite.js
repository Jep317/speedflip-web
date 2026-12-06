// Visite guidée d'un écran : une infobulle par panneau, le reste de l'écran assombri
// (projecteur). Chaque écran a la sienne, montrée une seule fois (voir aide.js).
//
// Navigation : →/[Entrée]/[Espace] ou A (ou la touche Saut) = suivant, ← = précédent,
// stick gauche à gauche / à droite, [Échap] = fermer. À la souris : boutons de la bulle et
// « Ne plus afficher l'aide » (désactive toute l'aide, réactivable dans Paramètres › Aide).

import { JAUNE, LIGNE, TEXTE, TEXTE_DOUX, Rect, draw, texte, texteMultiligne } from "./theme.js";
import { tr, trf } from "./langue.js";
import { NavManette, bouton, nbLignes } from "./ecran_presentation.js";
import { dessinerDemo } from "./demos_exercices.js";

// Une visite par écran (« lieu ») : onglet Tentative, Session (série en cours), écran de choix
// des exercices, et chaque exercice (avec une démo animée dans la 1re bulle).
// cible : nom de la zone fournie par l'application ("barre" = barre HTML au-dessus du canvas,
// "barre_…" = un élément de cette barre, voir ELEMENTS_BARRE).
// Une étape dont la zone n'existe pas sur l'écran (ex. pas de bandeau) est sautée.
const TEXTE_AVANCE = "Mode normal : tu marques un arrêt du stick sur la diagonale avant de sauter. C'est exagéré exprès, pour forcer le bon geste et bien séparer les temps. Mode avancé : plus d'arrêt, le flip doit juste partir dans la zone verte. C'est le vrai geste du speedflip, plus réaliste. Commence en normal, passe en avancé quand tu réussis bien. Bouton Y de la manette, touche Y ou clic. Stats séparées.";
const ETAPES_EXERCICE = [
  { cible: "consigne", titre: "La consigne", texte: "Ce qu'il faut faire à ce niveau. Elle change quand tu montes de niveau (en haut à droite)." },
  { cible: "bandeau", titre: "Les repères de l'exercice", texte: "Ils montrent en direct où tu en es dans l'essai : chaque repère s'allume quand l'étape est faite." },
  { cible: "retour", titre: "Le retour", texte: "Après chaque essai : réussi ou raté, et pourquoi, avec les mesures." },
  { cible: "compteurs", titre: "Tes compteurs", texte: "Réussites, essais et série en cours. Quelques réussites d'affilée font monter de niveau : l'exercice devient plus exigeant, jusqu'à la vitesse réelle." },
  { cible: "avance", titre: "Mode normal ou avancé ?", texte: TEXTE_AVANCE },
];
// Éléments de la barre HTML visés par une étape « barre_… » (sélecteurs CSS).
export const ELEMENTS_BARRE = {
  barre_mode: ".segment.mode",
  barre_fin: '.groupe[data-pour="tentative"] [data-cmd="fin_match"]',
};

/** Position horizontale (en unités du canvas) d'un élément de la barre, ou null. */
function elementBarre(cible, l) {
  if (typeof document === "undefined") return null;
  const el = document.querySelector(ELEMENTS_BARRE[cible]), cv = document.getElementById("ecran");
  if (!el || !cv || !cv.clientWidth) return null;
  const r = el.getBoundingClientRect(), rc = cv.getBoundingClientRect();
  if (!r.width) return null;
  const k = l / rc.width;
  return { gauche: (r.left - rc.left) * k, droite: (r.right - rc.left) * k };
}

export const VISITES = {
  tentative: [
    { cible: "cercle", titre: "Le cercle du stick", texte: "Ton stick gauche, en direct. Pendant un essai, la pastille ① blanche montre le stick au 1er saut (tu peux déjà t'y préparer en diagonale), la ② jaune le départ du flip au 2e saut : vise les zones vertes (11 h ou 1 h). La trace jaune va de ① à ②, la rose montre le cancel." },
    { cible: "jauges", titre: "La jauge de cancel", texte: "Elle monte pendant le flip, jusqu'à ce que tu tires le stick vers le bas. Reste dans le vert : moins de {ms} après le 2e saut. Dessous, la petite barre montre le délai entre tes deux sauts." },
    { cible: "panneau", titre: "Score et conseil", texte: "Après chaque tentative : une note sur 100, puis une jauge par critère, verte quand c'est réussi, avec la correction en quelques mots. Le pire est en haut : corrige-le d'abord. L'icône en haut à droite passe en tuiles." },
    { cible: "chrono", titre: "La chronologie", texte: "Le temps de la tentative, de gauche à droite (0 = 1er saut). Barres : saut, boost, air roll. Courbes : position du stick. Les repères montrent le 2e saut et le cancel. Bouton Chronologie (J) pour la masquer." },
    { cible: "barre_mode", titre: "Entraînement ou match", texte: "Entraînement : chaque 2e saut est analysé, avec ou sans le jeu. Match : lance une partie normale dans Rocket League, l'outil ouvert sur ton 2e écran. Il analyse tous les speedflips de ton match et ignore les sauts ordinaires. Clic ou touche M." },
    { cible: "barre", titre: "Les boutons du haut", texte: "Ralenti pour revoir un essai, 3-2-1-GO pour les kickoffs. Onglet Session : tes statistiques. Onglet Exercices : 4 jeux pour corriger un défaut. La roue dentée ouvre les Paramètres, où tu peux réactiver cette aide." },
  ],
  session: [
    { cible: "tuiles", titre: "Les chiffres de la série", texte: "Tentatives, taux de réussite (score ≥ {seuil}), série réussie en cours, et la moyenne ± l'écart sur les 10 dernières : plus l'écart est petit, plus tu es régulier." },
    { cible: "nuage", titre: "Tes points de flip", texte: "Chaque point montre où était ton stick au 2e saut. Un nuage serré dans le vert = un geste régulier. Un nuage étalé = un geste qui change d'un essai à l'autre." },
    { cible: "gauche_droite", titre: "Gauche et droite", texte: "Tes speedflips à gauche et à droite comparés. Souvent un côté est plus faible : c'est celui-là à travailler." },
    { cible: "pre_orientation", titre: "Pré-orientation", texte: "Si tu pousses le stick du côté opposé avant le flip (pour rester droit), ce tableau compare tes flips avec et sans." },
    { cible: "graphes", titre: "L'évolution", texte: "Score, angle et cancel au fil des essais. La bande verte est la zone visée." },
    { cible: "barre", titre: "Historique et rapport de match", texte: "Historique : toutes tes sessions enregistrées, à comparer et à rouvrir. Rapport de match : passe en mode Match, joue, puis « Fin de match »." },
  ],
  // visite montrée la 1re fois que le mode Match est actif dans l'onglet Tentative
  match: [
    { cible: "barre_mode", titre: "Mode Match : analyse tes vrais matchs", texte: "Joue une partie normale (en ligne, privée ou contre des bots), l'outil ouvert sur ton 2e écran. Il analyse chaque speedflip du match, kickoffs compris, et ignore les sauts ordinaires (aériens, dodges). Il lit seulement ta manette : aucun risque avec l'anti-cheat." },
    { cible: "panneau", titre: "Pendant le match", texte: "Chaque speedflip s'affiche ici avec sa note et son conseil. Un coup d'œil entre deux actions suffit : tu pourras tout revoir après le match." },
    { cible: "barre_fin", titre: "À la fin du match", texte: "Le jeu ne transmet rien à l'outil : quand le match est fini, clique « Fin de match » (ou touche F). Le rapport montre tes kickoffs, tes speedflips réussis, le défaut à travailler en priorité et la comparaison avec tes 5 derniers matchs. Il reste dans Session › Rapport de match." },
  ],
  exercices: [
    { cible: "cartes", titre: "4 exercices", texte: "Chacun travaille un défaut précis du speedflip, avec des niveaux. Ouvre-en un : clic, touches 1 à 4, ou stick + A. Chaque exercice commence par une petite démo." },
    { cible: "avance", titre: "Mode normal ou avancé ?", texte: TEXTE_AVANCE },
    { cible: "panneau", titre: "Tes stats d'exercices", texte: "Réussites, meilleure série et niveau atteint pour chaque exercice. Elles restent dans ce navigateur, séparées de la Session." },
  ],
  feu_vert: [{ cible: "cercle", demo: "feu_vert", titre: "Feu vert : le timing de l'appui", texte: "Pose le stick dans la zone diagonale et garde-le immobile : la zone s'allume en vert. Appuie sur Saut pendant qu'elle est allumée. À chaque niveau, le feu dure moins longtemps." }, ...ETAPES_EXERCICE],
  pose_saute_tire: [{ cible: "cercle", demo: "pose_saute_tire", titre: "Pose, saute, tire : séparer les temps", texte: "1er saut, stick posé en diagonale, attends que « Pose » devienne vert, 2e saut, et seulement après tire le stick vers le bas. Ça corrige le cancel anticipé (stick baissé avant le 2e saut)." }, ...ETAPES_EXERCICE],
  metronome: [{ cible: "cercle", demo: "metronome", titre: "Métronome : le rythme", texte: "Joue les 4 temps sur les sons : 1 Boost, 2 1er saut, 3 Flip (2e saut en diagonale), 4 Tirer. Ça commence au ralenti, puis accélère palier par palier jusqu'à la vitesse réelle." }, ...ETAPES_EXERCICE],
  calque: [{ cible: "cercle", demo: "calque", titre: "Calque : la forme du geste", texte: "Suis le tracé fantôme avec le stick : jaune avant le 2e saut, rose après. Saute quand tu es sur l'étoile. Le score note la forme du tracé et le point d'appui." }, ...ETAPES_EXERCICE],
};

export class Visite {
  /** `lieu` : clé de VISITES ; `zones` : zones présentes à l'ouverture (les étapes sans zone sont sautées). */
  constructor(conf, assignation = null, repos = null, lieu = "tentative", zones = null) {
    this.conf = conf;
    this.lieu = lieu;
    this.etapes = VISITES[lieu].filter((e) => e.cible.startsWith("barre") || zones === null || zones[e.cible]);
    this._debut = performance.now() / 1000;
    this.etape = 0;
    this.termine = false;
    this.ne_plus_afficher = false;
    this.nav = new NavManette(conf, assignation, repos);
    this._zones = {};
  }

  get cible() {
    return this.etapes[this.etape].cible;
  }

  suivant() {
    if (this.etape >= this.etapes.length - 1) this.termine = true;
    else this.etape += 1;
  }

  precedent() {
    this.etape = Math.max(0, this.etape - 1);
  }

  traiter(ech) {
    if (this.termine) return;
    const r = this.nav.traiter(ech);
    if (r === "valider" || r === 1) this.suivant();
    else if (r === -1) this.precedent();
  }

  /** Renvoie true si la touche est utilisée (toutes le sont pendant la visite). */
  touche(key) {
    if (key === "arrowleft" || key === "arrowup") this.precedent();
    else if (key === "arrowright" || key === "arrowdown" || key === "enter" || key === " ") this.suivant();
    else if (key === "escape") this.termine = true;
    return true;
  }

  clic(pos) {
    const z = this._zones;
    if (z.ne_plus?.collidepoint(pos)) {
      this.ne_plus_afficher = true;
      this.termine = true;
    } else if (z.fermer?.collidepoint(pos)) this.termine = true;
    else if (z.precedent?.collidepoint(pos)) this.precedent();
    else if (z.suivant?.collidepoint(pos)) this.suivant();
  }

  /** `zones` : Rect de chaque panneau (cercle, jauges, panneau, chrono), mesurés au dernier dessin. */
  dessiner(ctx, polices, l, h, zones, souris = [-1, -1]) {
    const et = this.etapes[this.etape];
    const dansBarre = et.cible.startsWith("barre");
    let cible = dansBarre ? null : zones[et.cible] || null;
    // projecteur : tout assombri sauf la cible
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, l, h);
    if (cible) {
      const c = cible.inflate(8, 8);
      ctx.roundRect(c.x, c.y, c.w, c.h, 12);
    }
    ctx.fillStyle = "rgba(8,10,14,0.78)";
    ctx.fill("evenodd");
    ctx.restore();
    if (cible) draw.rect(ctx, JAUNE, cible.inflate(8, 8), 2, 12);

    // bulle
    const pTag = polices.get(12, true), pTitre = polices.get(18, true), pTxt = polices.get(14), pB = polices.get(13, true);
    const pLien = polices.get(13), pAide = polices.get(12);
    const lb = et.demo ? 480 : 420, pad = 18;
    const corps = trf(et.texte, { ms: `${this.conf.analyse.cancel_ideal_max_ms} ms`, seuil: this.conf.session.seuil_reussite });
    const hDemo = et.demo ? 196 : 0;
    const hb = pad + pTag.get_linesize() + 6 + pTitre.get_linesize() + 8 + hDemo
      + nbLignes(corps, pTxt, lb - 2 * pad) * pTxt.get_linesize() + 14 + 1 + 12 + pB.get_linesize() + 12 + 8 + pAide.get_linesize() + pad - 6;
    let bx, by, fleche = null;
    const elt = et.cible.startsWith("barre_") ? elementBarre(et.cible, l) : null;
    if (elt !== null) {
      const cx = (elt.gauche + elt.droite) / 2;
      bx = Math.max(8, Math.min(l - lb - 8, Math.floor(cx - lb / 2)));
      by = 24;
      fleche = ["haut", Math.max(bx + 24, Math.min(bx + lb - 24, cx))];
    } else if (cible === null) {
      bx = Math.floor(l / 2 - lb / 2);
      by = 24;
      fleche = ["haut", bx + lb / 2];
    } else if (cible.right + 24 + lb <= l - 8) {
      bx = cible.right + 24;
      by = Math.max(8, Math.min(h - hb - 8, cible.top + 30));
      fleche = ["gauche", by + 32];
    } else if (cible.left - 24 - lb >= 8) {
      bx = cible.left - 24 - lb;
      by = Math.max(8, Math.min(h - hb - 8, cible.top + 30));
      fleche = ["droite", by + 32];
    } else if (cible.top - 24 - hb >= 8) {
      bx = Math.max(8, Math.min(l - lb - 8, cible.centerx - lb / 2));
      by = cible.top - 24 - hb;
      fleche = ["bas", Math.max(bx + 24, Math.min(bx + lb - 24, cible.centerx))];
    } else {
      bx = Math.max(8, Math.min(l - lb - 8, cible.centerx - lb / 2));
      by = Math.max(8, cible.centery - hb / 2);
    }
    const bulle = new Rect(bx, by, lb, hb);
    draw.rect(ctx, [26, 29, 38], bulle, 0, 12);
    draw.rect(ctx, LIGNE, bulle, 1, 12);
    if (fleche) {
      const [cote, v] = fleche;
      const pts = cote === "gauche" ? [[bulle.left + 1, v - 9], [bulle.left - 10, v], [bulle.left + 1, v + 9]]
        : cote === "droite" ? [[bulle.right - 1, v - 9], [bulle.right + 10, v], [bulle.right - 1, v + 9]]
          : cote === "haut" ? [[v - 9, bulle.top + 1], [v, bulle.top - 10], [v + 9, bulle.top + 1]]
            : [[v - 9, bulle.bottom - 1], [v, bulle.bottom + 10], [v + 9, bulle.bottom - 1]];
      draw.polygon(ctx, [26, 29, 38], pts);
      draw.lines(ctx, LIGNE, false, pts, 1);
    }
    let y = bulle.top + pad;
    texte(ctx, pTag, trf("ÉTAPE {n} SUR {total}", { n: this.etape + 1, total: this.etapes.length }), JAUNE, [bulle.left + pad, y]);
    const z = {};
    // fermer (croix)
    z.fermer = new Rect(bulle.right - pad - 20, y - 4, 24, 24);
    const fc = z.fermer.center, survolF = z.fermer.collidepoint(souris);
    draw.line(ctx, survolF ? TEXTE : TEXTE_DOUX, [fc[0] - 6, fc[1] - 6], [fc[0] + 6, fc[1] + 6], 2);
    draw.line(ctx, survolF ? TEXTE : TEXTE_DOUX, [fc[0] + 6, fc[1] - 6], [fc[0] - 6, fc[1] + 6], 2);
    y += pTag.get_linesize() + 6;
    texte(ctx, pTitre, tr(et.titre), TEXTE, [bulle.left + pad, y]);
    y += pTitre.get_linesize() + 8;
    if (et.demo) {
      dessinerDemo(ctx, polices, et.demo, new Rect(bulle.left + pad, y, lb - 2 * pad, 186), performance.now() / 1000 - this._debut);
      y += hDemo;
    }
    y = texteMultiligne(ctx, pTxt, corps, [200, 204, 214], [bulle.left + pad, y], lb - 2 * pad) + 14;
    draw.line(ctx, [40, 44, 56], [bulle.left + pad, y], [bulle.right - pad, y]);
    y += 12;
    const yb = y + Math.floor((pB.get_linesize() + 14) / 2) - 7;
    const dernier = this.etape === this.etapes.length - 1;
    z.suivant = bouton(ctx, pB, tr(dernier ? "Terminer" : "Suivant"), [bulle.right - pad, yb], "midright", "plein", JAUNE);
    if (this.etape > 0) {
      const pos = [z.suivant.left - 8, yb];
      z.precedent = bouton(ctx, pB, tr("Précédent"), pos, "midright", "cadre", null, false);
      if (z.precedent.collidepoint(souris)) bouton(ctx, pB, tr("Précédent"), pos, "midright", "cadre", null, true);
    }
    const lien = tr("Ne plus afficher l'aide");
    const rl = texte(ctx, pLien, lien, z.ne_plus?.collidepoint(souris) ? TEXTE : TEXTE_DOUX, [bulle.left + pad, yb], "midleft");
    z.ne_plus = rl.inflate(8, 10);
    const survolL = z.ne_plus.collidepoint(souris);
    if (survolL) texte(ctx, pLien, lien, TEXTE, [bulle.left + pad, yb], "midleft");
    draw.line(ctx, survolL ? TEXTE : TEXTE_DOUX, [rl.left, rl.bottom - 2], [rl.right, rl.bottom - 2]);
    y = yb + Math.floor((pB.get_linesize() + 14) / 2) + 8;
    texte(ctx, pAide, tr("[←/→] ou stick  ·  [Entrée] ou A : suivant  ·  [Échap] : fermer"), TEXTE_DOUX, [bulle.centerx, y], "midtop");
    this._zones = z;
  }
}
