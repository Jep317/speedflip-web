// Présentation de première visite : écran plein en 4 pages, avant l'assignation des touches.
// 1. Le speedflip en 5 temps (animation : la manette vue de dessus + le cercle de l'analyseur).
// 2. Comment ça marche (manette, lecture seule, tentatives).
// 3. Entraînement ou match (les deux usages, et le rapport de fin de match).
// 4. Lire le résultat (score et conseil, cercle et jauge, Session et Exercices).
//
// Navigation : ←/→ ou stick gauche (un coup franc), [Entrée] / [Espace] ou A (ou la touche
// Saut) = page suivante, [Échap] = passer. À la souris : boutons et case « Ne plus afficher
// l'aide ». Même logique d'entrée que l'écran de langue (ecran_langue.js).

import { BLEU, FOND, JAUNE, LIGNE, ORANGE, PANNEAU, ROUGE, TEXTE, TEXTE_DOUX, VERT, Rect, css, draw, etoile, croix, texte, texteMultiligne } from "./theme.js";
import { tr, trf } from "./langue.js";

const SEUIL_STICK = 0.7;
const RETOUR_CENTRE = 0.3;
const ROSE = [255, 110, 170];

/** Navigation à la manette commune à la présentation et à la visite : boutons de validation + stick gauche. */
export class NavManette {
  constructor(conf, assignation, repos) {
    this.axe_x = conf.manette.axe_x;
    const saut = (assignation || {}).saut || {};
    this.valider = new Set([0]);
    if (saut.type === "bouton") this.valider.add(saut.index);
    this._prec = new Set();
    if (repos) repos.boutons.forEach((b, i) => { if (b) this._prec.add(i); });
    this._arme = true;
  }

  /** Renvoie "valider", -1 / +1 (stick), ou null. */
  traiter(ech) {
    if (!ech) return null;
    let res = null;
    const tenus = new Set();
    ech.boutons.forEach((b, i) => { if (b) tenus.add(i); });
    for (const b of tenus) if (!this._prec.has(b) && this.valider.has(b)) res = "valider";
    this._prec = tenus;
    const x = this.axe_x >= 0 && this.axe_x < ech.axes.length ? ech.axes[this.axe_x] : 0;
    if (Math.abs(x) < RETOUR_CENTRE) this._arme = true;
    else if (Math.abs(x) >= SEUIL_STICK && this._arme && res === null) {
      this._arme = false;
      res = x < 0 ? -1 : 1;
    }
    return res;
  }
}

/** Bouton arrondi ; renvoie son Rect. `style` : "plein" (couleur), "cadre" ou "texte". */
export function bouton(ctx, police, libelle, pos, ancre, style, coul, survol) {
  const [w, h] = police.size(libelle);
  const r = Rect.ancre(w + 32, h + 14, ancre, pos);
  if (style === "plein") draw.rect(ctx, coul, r, 0, 8);
  else if (style === "cadre") {
    if (survol) draw.rect(ctx, LIGNE, r, 0, 8);
    draw.rect(ctx, LIGNE, r, 1, 8);
  } else if (survol) draw.rect(ctx, LIGNE, r, 0, 8);
  texte(ctx, police, libelle, style === "plein" ? FOND : style === "cadre" ? TEXTE : TEXTE_DOUX, r.center, "center");
  return r;
}

/** Case à cocher + libellé ; renvoie le Rect cliquable. */
export function caseACocher(ctx, police, libelle, coche, pos, survol) {
  const c = police.get_linesize() - 4;
  const r = new Rect(pos[0], pos[1] - Math.floor(c / 2), c, c);
  draw.rect(ctx, coche ? VERT : FOND, r, 0, 4);
  draw.rect(ctx, coche ? VERT : survol ? TEXTE_DOUX : LIGNE, r, 2, 4);
  if (coche) draw.lines(ctx, FOND, false, [[r.left + c * 0.22, r.top + c * 0.52], [r.left + c * 0.42, r.top + c * 0.72], [r.left + c * 0.78, r.top + c * 0.3]], 2);
  const t = texte(ctx, police, libelle, survol ? TEXTE : TEXTE_DOUX, [r.right + 8, pos[1]], "midleft");
  return new Rect(r.left - 4, r.top - 4, t.right - r.left + 8, c + 8);
}

/** Nombre de lignes de `txt` coupé à `largeur` (même découpe que texteMultiligne). */
export function nbLignes(txt, police, largeur) {
  let n = 0, ligne = "";
  for (const mot of txt.split(/\s+/).filter(Boolean)) {
    const essai = `${ligne} ${mot}`.trim();
    if (police.size(essai)[0] > largeur && ligne) {
      n += 1;
      ligne = mot;
    } else ligne = essai;
  }
  return n + (ligne ? 1 : 0);
}

// --- Animation du geste ---------------------------------------------------------------
// D'abord au ralenti, temps par temps (environ 2 s chacun, avec sa légende), puis deux fois
// à vitesse réelle. Chaque tempo donne les instants (s) des événements du geste.
const LENT = {
  boost: [0.7, 12.0], j1: [2.4, 3.0], diag: [3.1, 4.3], j2: [6.8, 7.9], cancel: [9.0, 9.6], retour: [11.3, 11.9],
  fondu: 11.9, fin: 12.6, debuts: [0, 2.2, 4.5, 6.6, 8.7], finEtapes: 11.3,
};
const REEL = {
  boost: [0.3, 2.6], j1: [0.6, 0.72], diag: [0.75, 1.05], j2: [1.32, 1.44], cancel: [1.34, 1.44], retour: [2.4, 2.8],
  fondu: 3.4, fin: 4.2, debuts: [0, 0.6, 1.05, 1.32, 1.4], finEtapes: 2.8,
};
export const DUREE_GESTE = LENT.fin + 2 * REEL.fin;
const ETAPES_GESTE = [
  ["Boost", "Tiens le boost dès le départ"],
  ["1er saut", "1er saut court, puis stick vers la diagonale (11 h ou 1 h)"],
  ["Diagonale", "Stick posé dans la zone verte, stable"],
  ["2e saut", "2e saut : le flip part en diagonale"],
  ["Cancel", "Cancel : tire le stick vers le bas, tout de suite après"],
];
const MANETTE = new Path2D("M70,18 H200 C238,18 256,40 264,76 L278,146 C283,174 266,186 248,181 C231,176 218,158 206,143 H64 C52,158 39,176 22,181 C4,186 -13,174 -8,146 L6,76 C14,40 32,18 70,18 Z");

function lisse(a) { return a * a * (3 - 2 * a); }
function mel(p, q, a) { return [p[0] + (q[0] - p[0]) * a, p[1] + (q[1] - p[1]) * a]; }
const dans = (t, [a, b]) => t >= a && t < b;

/** Tempo et instant dans ce tempo, pour un instant de la boucle complète. */
export function phaseGeste(secondes) {
  const t = ((secondes % DUREE_GESTE) + DUREE_GESTE) % DUREE_GESTE;
  if (t < LENT.fin) return { tempo: LENT, t, lent: true };
  return { tempo: REEL, t: (t - LENT.fin) % REEL.fin, lent: false };
}

/** Position du stick (x, y vers le haut) : centre → 11 h → 2e saut → cancel vers 7 h → centre. */
export function stickGeste(tp, t) {
  const c = [0, 0], d = [-0.475, 0.823], k = [-0.5, -0.866];
  if (t < tp.diag[0]) return c;
  if (t < tp.diag[1]) return mel(c, d, lisse((t - tp.diag[0]) / (tp.diag[1] - tp.diag[0])));
  if (t < tp.cancel[0]) return d;
  if (t < tp.cancel[1]) return mel(d, k, lisse((t - tp.cancel[0]) / (tp.cancel[1] - tp.cancel[0])));
  if (t < tp.retour[0]) return k;
  if (t < tp.retour[1]) return mel(k, c, lisse((t - tp.retour[0]) / (tp.retour[1] - tp.retour[0])));
  return c;
}

/** Numéro de l'étape en cours (0 à 4), ou -1 avant / après le geste. */
export function etapeGeste(tp, t) {
  if (t >= tp.finEtapes) return -1;
  let n = 0;
  tp.debuts.forEach((d, i) => { if (t >= d) n = i; });
  return n;
}

export function secteur(ctx, cx, cy, a1, a2, r0, r1, coul) {
  // angles en degrés, dans le sens horaire depuis le haut
  const rad = (a) => ((a - 90) * Math.PI) / 180;
  ctx.beginPath();
  ctx.arc(cx, cy, r1, rad(a1), rad(a2));
  ctx.arc(cx, cy, r0, rad(a2), rad(a1), true);
  ctx.closePath();
  ctx.fillStyle = css(coul);
  ctx.fill();
}

/** Dessine l'animation dans `rect` (proportions 560 × 340 gardées), à l'instant `secondes` de la boucle. */
export function dessinerGeste(ctx, polices, rect, secondes) {
  const { tempo: tp, t, lent } = phaseGeste(secondes);
  const s = Math.min(rect.width / 560, rect.height / 340);
  const ox = rect.centerx - 280 * s, oy = rect.centery - 170 * s;
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(s, s);
  draw.rect(ctx, PANNEAU, new Rect(0, 0, 560, 340), 0, 12);
  const p12 = polices.get(12), p11 = polices.get(11), p10g = polices.get(10, true);
  texte(ctx, p12, tr("Ta manette, vue de dessus"), TEXTE_DOUX, [150, 14], "midtop");
  texte(ctx, p12, tr("Ce que l'analyseur voit"), TEXTE_DOUX, [430, 14], "midtop");
  texte(ctx, polices.get(11, true), lent ? tr("AU RALENTI") : tr("VITESSE RÉELLE"), lent ? BLEU : ORANGE, [548, 244], "bottomright");

  const st = stickGeste(tp, t);
  const boost = dans(t, tp.boost);
  const saut = dans(t, tp.j1) || dans(t, tp.j2);
  const geste = t >= tp.diag[0] && t < tp.retour[1];
  // manette vue de dessus
  ctx.save();
  ctx.translate(16, 60);
  ctx.fillStyle = "rgb(32,36,47)";
  ctx.fill(MANETTE);
  ctx.strokeStyle = css(LIGNE);
  ctx.lineWidth = 2;
  ctx.stroke(MANETTE);
  draw.circle(ctx, FOND, [72, 70], 27);
  draw.circle(ctx, LIGNE, [72, 70], 27, 1);
  draw.circle(ctx, [70, 76, 92], [72 + st[0] * 12, 70 - st[1] * 12], 16);
  draw.circle(ctx, geste ? JAUNE : [90, 96, 112], [72 + st[0] * 12, 70 - st[1] * 12], 16, 2);
  draw.circle(ctx, FOND, [172, 118], 20);
  draw.circle(ctx, [52, 57, 70], [172, 118], 12);
  draw.polygon(ctx, [52, 57, 70], [[94, 110], [104, 110], [104, 100], [114, 100], [114, 110], [124, 110], [124, 120], [114, 120], [114, 130], [104, 130], [104, 120], [94, 120]]);
  draw.circle(ctx, [52, 57, 70], [212, 58], 9);
  draw.circle(ctx, [52, 57, 70], [194, 76], 9);
  if (boost) draw.circle(ctx, [255, 150, 40, 70], [230, 76], 14);
  if (saut) draw.circle(ctx, [80, 200, 120, 70], [212, 94], 14);
  draw.circle(ctx, boost ? ORANGE : [52, 57, 70], [230, 76], 9);
  draw.circle(ctx, saut ? VERT : [52, 57, 70], [212, 94], 9);
  texte(ctx, p10g, "A", FOND, [212, 94], "center");
  texte(ctx, p10g, "B", FOND, [230, 76], "center");
  texte(ctx, p11, tr("Saut"), saut ? VERT : TEXTE_DOUX, [224, 112], "topleft");
  texte(ctx, p11, tr("Boost"), boost ? ORANGE : TEXTE_DOUX, [244, 58], "topleft");
  texte(ctx, p11, tr("stick gauche"), TEXTE_DOUX, [72, 30], "midbottom");
  ctx.restore();

  // cercle de l'analyseur
  const cx = 430, cy = 150, R = 100, rz = 50;
  for (const [a1, a2] of [[-90, -45], [-15, 15], [45, 90]]) secteur(ctx, cx, cy, a1, a2, rz, R, [235, 80, 80, 33]);
  for (const [a1, a2] of [[-45, -15], [15, 45]]) secteur(ctx, cx, cy, a1, a2, rz, R, [80, 200, 120, 72]);
  ctx.beginPath();
  ctx.arc(cx, cy, R, (30 * Math.PI) / 180, (150 * Math.PI) / 180);
  ctx.closePath();
  ctx.fillStyle = css([80, 160, 255, 46]);
  ctx.fill();
  draw.circle(ctx, LIGNE, [cx, cy], R, 2);
  ctx.setLineDash([4, 4]);
  draw.circle(ctx, TEXTE_DOUX, [cx, cy], rz, 1);
  ctx.setLineDash([]);
  draw.line(ctx, [40, 44, 56], [cx - R, cy], [cx + R, cy]);
  draw.line(ctx, [40, 44, 56], [cx, cy - R], [cx, cy + R]);
  texte(ctx, p11, tr("11 h"), TEXTE_DOUX, [cx - 0.5 * (R + 12), cy - 0.866 * (R + 12)], "bottomright");
  texte(ctx, p11, tr("1 h"), TEXTE_DOUX, [cx + 0.5 * (R + 12), cy - 0.866 * (R + 12)], "bottomleft");
  const vers = (p) => [cx + p[0] * R, cy - p[1] * R];
  const fondu = t < tp.fondu ? 1 : Math.max(0, 1 - (t - tp.fondu) / (tp.fin - tp.fondu));
  const trace = (a, b, coul) => {
    if (t < a) return;
    const fin = Math.min(t, b), pts = [];
    for (let i = 0; i <= 30; i++) pts.push(vers(stickGeste(tp, a + ((fin - a) * i) / 30)));
    ctx.globalAlpha = fondu;
    draw.lines(ctx, coul, false, pts, 3);
    ctx.globalAlpha = 1;
  };
  trace(tp.j1[0], tp.j2[0], JAUNE);
  trace(tp.j2[0], tp.retour[0], ROSE);
  if (t >= tp.j2[0] && fondu > 0) {
    const e = vers(stickGeste(tp, tp.j2[0]));
    ctx.globalAlpha = fondu;
    etoile(ctx, JAUNE, e, 9);
    texte(ctx, polices.get(12, true), "−30°", VERT, [e[0] - 14, e[1] + 4], "midright");
    if (t >= tp.cancel[1]) croix(ctx, ROUGE, vers(stickGeste(tp, tp.cancel[1])), 6, 3);
    ctx.globalAlpha = 1;
  }
  draw.circle(ctx, TEXTE, vers(st), 6);

  // les 5 temps : pastilles (l'étape en cours allumée) et légende
  const n = etapeGeste(tp, t);
  const pP = polices.get(12, true);
  const libelles = ETAPES_GESTE.map(([court], i) => `${i + 1}  ${tr(court)}`);
  const largeurs = libelles.map((l) => pP.size(l)[0] + 20);
  const total = largeurs.reduce((a, b) => a + b, 0) + 8 * (libelles.length - 1);
  let x = 280 - total / 2;
  libelles.forEach((lib, i) => {
    const r = new Rect(x, 262, largeurs[i], 24);
    const actif = i === n, fait = n === -1 ? t >= tp.finEtapes : i < n;
    draw.rect(ctx, actif ? VERT : FOND, r, 0, 12);
    draw.rect(ctx, actif ? VERT : fait ? [60, 120, 80] : LIGNE, r, 1, 12);
    texte(ctx, pP, lib, actif ? FOND : fait ? [150, 200, 165] : TEXTE_DOUX, r.center, "center");
    x += largeurs[i] + 8;
  });
  let legende;
  if (!lent) legende = tr("À vitesse réelle : tout le geste tient en une seconde et demie");
  else if (n === -1) legende = tr("Et maintenant, à vitesse réelle…");
  else legende = tr(ETAPES_GESTE[n][1]);
  texte(ctx, polices.get(15), legende, TEXTE, [280, 314], "center");
  ctx.restore();
}

// --- Pages --------------------------------------------------------------------------
const PAGES = [
  { titre: "Le speedflip en 5 temps", sous: "Le kickoff le plus rapide de Rocket League. L'analyseur mesure chacun de ces temps et te dit lequel corriger.", cartes: null },
  {
    titre: "Comment ça marche", sous: "Rien à régler dans le jeu : l'outil lit ta manette, c'est tout.", cartes: [
      ["1 · MANETTE", VERT, "Branche-la, appuie sur un bouton", "Le navigateur ne voit la manette qu'après un appui. Ensuite tu choisis tes touches Saut, Boost, Air roll."],
      ["2 · SANS RISQUE", BLEU, "Lecture seule", "Comme un testeur de manette : rien n'est envoyé au jeu, aucun risque avec l'anti-cheat. Le jeu peut même être fermé."],
      ["3 · ESSAIE", JAUNE, "Fais des speedflips", "Chaque 1er saut suivi d'un 2e saut est une tentative. Même ratée, elle est analysée."],
    ],
  },
  {
    titre: "Entraînement ou match", sous: "Deux façons de t'en servir. Tu choisis en haut : Entraînement | Match (touche M).", cartes: [
      ["ENTRAÎNEMENT", VERT, "Répète le geste", "Avec ou sans le jeu : chaque 2e saut est analysé. 3-2-1-GO simule un kickoff, et les Exercices corrigent un défaut précis."],
      ["MATCH", JAUNE, "Analyse tes vrais matchs", "Lance une partie normale, l'outil ouvert sur ton 2e écran. Il analyse tous les speedflips du match, kickoffs compris, et ignore les sauts ordinaires (aériens, dodges)."],
      ["RAPPORT", BLEU, "À la fin du match", "Clique « Fin de match » (ou F) : tes kickoffs, tes speedflips réussis, le défaut à travailler en priorité, et la comparaison avec tes derniers matchs."],
    ],
  },
  {
    titre: "Lire le résultat", sous: "Après chaque tentative, regarde dans cet ordre :", cartes: [
      ["SCORE ET CONSEIL", VERT, "Le panneau de droite", "Une note sur 100 et une phrase : le défaut qui coûte le plus de points, avec quoi faire."],
      ["LE GESTE", ROSE, "Le cercle et la jauge", "L'étoile doit tomber dans le vert, la jauge de cancel rester basse (moins de {ms})."],
      ["PROGRESSER", ORANGE, "Session et Exercices", "Session : ta régularité. Exercices : 4 jeux pour corriger un défaut précis."],
    ],
  },
];

export class EcranPresentation {
  /** `repos` : dernier échantillon de la manette (boutons déjà tenus : pas un appui), ou null. */
  constructor(conf, assignation = null, repos = null) {
    this.conf = conf;
    this.page = 0;
    this.termine = false;
    this.ne_plus_afficher = false;
    this.nav = new NavManette(conf, assignation, repos);
    this._zones = {};
    this._debut = performance.now() / 1000;
  }

  get nbPages() { return PAGES.length; }

  suivant() {
    if (this.page >= PAGES.length - 1) this.termine = true;
    else this.page += 1;
  }

  precedent() {
    this.page = Math.max(0, this.page - 1);
  }

  traiter(ech) {
    if (this.termine) return;
    const r = this.nav.traiter(ech);
    if (r === "valider") this.suivant();
    else if (r === -1) this.precedent();
    else if (r === 1) this.suivant();
  }

  touche(key) {
    if (key === "arrowleft" || key === "arrowup") this.precedent();
    else if (key === "arrowright" || key === "arrowdown" || key === "enter" || key === " " || key === "tab") this.suivant();
    else if (key === "escape") this.termine = true;
  }

  clic(pos) {
    const z = this._zones;
    if (z.case?.collidepoint(pos)) this.ne_plus_afficher = !this.ne_plus_afficher;
    else if (z.passer?.collidepoint(pos)) this.termine = true;
    else if (z.precedent?.collidepoint(pos)) this.precedent();
    else if (z.suivant?.collidepoint(pos)) this.suivant();
    else (z.points || []).forEach((r, i) => { if (r.collidepoint(pos)) this.page = i; });
  }

  dessiner(ctx, polices, l, h, souris = [-1, -1]) {
    const rect = new Rect(12, 12, l - 24, h - 24);
    draw.rect(ctx, PANNEAU, rect, 0, 12);
    const p = PAGES[this.page];
    const pTitre = polices.get(Math.max(26, Math.floor(h / 20)), true);
    const pSous = polices.get(Math.max(15, Math.floor(h / 44)));
    const pBouton = polices.get(Math.max(14, Math.floor(h / 50)), true);
    const pAide = polices.get(Math.max(13, Math.floor(h / 54)));
    let y = rect.top + Math.trunc(rect.height * 0.06);
    texte(ctx, pTitre, tr(p.titre), TEXTE, [rect.centerx, y], "midtop");
    y += pTitre.get_linesize() + 4;
    texte(ctx, pSous, tr(p.sous), TEXTE_DOUX, [rect.centerx, y], "midtop");
    y += pSous.get_linesize() + Math.trunc(rect.height * 0.04);

    // bas de l'écran : aide clavier, boutons, points
    const yAide = rect.bottom - 14 - pAide.get_linesize();
    texte(ctx, pAide, tr("[←/→] ou stick : changer de page  ·  [Entrée] ou A : suivant  ·  [Échap] : passer"), TEXTE_DOUX, [rect.centerx, yAide], "midtop");
    const yBoutons = yAide - 16 - Math.floor((pBouton.get_linesize() + 14) / 2);
    const marge = rect.left + 28, droite = rect.right - 28;
    const dernier = this.page === PAGES.length - 1;
    const z = {};
    z.suivant = bouton(ctx, pBouton, tr(dernier ? "C'est parti" : "Suivant"), [droite, yBoutons], "midright", "plein", VERT);
    z.precedent = this.page > 0 ? bouton(ctx, pBouton, tr("Précédent"), [z.suivant.left - 10, yBoutons], "midright", "cadre", null, false) : null;
    if (z.precedent && z.precedent.collidepoint(souris)) bouton(ctx, pBouton, tr("Précédent"), [z.suivant.left - 10, yBoutons], "midright", "cadre", null, true);
    const gPasser = (z.precedent || z.suivant).left - 10;
    z.passer = bouton(ctx, pBouton, tr("Passer"), [gPasser, yBoutons], "midright", "texte", null, false);
    if (z.passer.collidepoint(souris)) bouton(ctx, pBouton, tr("Passer"), [gPasser, yBoutons], "midright", "texte", null, true);
    const pCase = polices.get(Math.max(14, Math.floor(h / 50)));
    z.case = caseACocher(ctx, pCase, tr("Ne plus afficher l'aide"), this.ne_plus_afficher, [marge, yBoutons], false);
    if (z.case.collidepoint(souris)) caseACocher(ctx, pCase, tr("Ne plus afficher l'aide"), this.ne_plus_afficher, [marge, yBoutons], true);
    const yPoints = yBoutons - Math.floor((pBouton.get_linesize() + 14) / 2) - 22;
    z.points = PAGES.map((_, i) => {
      const r = new Rect(rect.centerx + (i - (PAGES.length - 1) / 2) * 22 - 6, yPoints - 6, 12, 12);
      draw.circle(ctx, i === this.page ? VERT : LIGNE, r.center, 6);
      return r.inflate(8, 8);
    });
    this._zones = z;

    // contenu
    const contenu = new Rect(rect.left + 40, y, rect.width - 80, yPoints - 22 - y);
    if (p.cartes === null) {
      const hAnim = Math.min(contenu.height, Math.trunc((contenu.width * 340) / 560), 340 * 1.7);
      const zoneAnim = new Rect(0, 0, (hAnim * 560) / 340, hAnim);
      zoneAnim.center = contenu.center;
      dessinerGeste(ctx, polices, zoneAnim, performance.now() / 1000 - this._debut);
      draw.rect(ctx, LIGNE, zoneAnim, 1, 12);
    } else {
      const n = p.cartes.length, ecart = 22, pad = 24;
      const larg = Math.min(380, Math.floor((contenu.width - (n - 1) * ecart) / n));
      const pTag = polices.get(Math.max(13, Math.floor(h / 56)), true);
      const pT = polices.get(Math.max(18, Math.floor(h / 34)), true);
      const pTxt = polices.get(Math.max(15, Math.floor(h / 44)));
      const textes = p.cartes.map(([tag, coul, titre, txt]) => [tr(tag), coul, tr(titre), trf(txt, { ms: `${this.conf.analyse.cancel_ideal_max_ms} ms` })]);
      // hauteur commune : celle de la carte la plus remplie
      const hContenu = Math.max(...textes.map(([, , titre, txt]) => pTag.get_linesize() + 10
        + nbLignes(titre, pT, larg - 2 * pad) * pT.get_linesize() + 10 + nbLignes(txt, pTxt, larg - 2 * pad) * pTxt.get_linesize()));
      const haut = Math.min(contenu.height, hContenu + 2 * pad + 6);
      const x0 = contenu.centerx - Math.floor((n * larg + (n - 1) * ecart) / 2);
      const yc = contenu.centery - Math.floor(haut / 2);
      textes.forEach(([tag, coul, titre, txt], i) => {
        const r = new Rect(x0 + i * (larg + ecart), yc, larg, haut);
        draw.rect(ctx, FOND, r, 0, 12);
        draw.rect(ctx, LIGNE, r, 1, 12);
        draw.rect(ctx, coul, new Rect(r.left + pad, r.top, 36, 3), 0, 2);
        let yy = r.top + pad;
        texte(ctx, pTag, tag, coul, [r.left + pad, yy]);
        yy += pTag.get_linesize() + 10;
        yy = texteMultiligne(ctx, pT, titre, TEXTE, [r.left + pad, yy], larg - 2 * pad) + 10;
        texteMultiligne(ctx, pTxt, txt, [200, 204, 214], [r.left + pad, yy], larg - 2 * pad);
      });
    }
  }
}
