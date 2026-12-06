// Présentation de première visite : écran plein en 3 pages, avant l'assignation des touches.
// 1. Le speedflip en 5 temps (animation : la manette vue de dessus + le cercle de l'analyseur).
// 2. Comment ça marche (manette, lecture seule, tentatives).
// 3. Lire le résultat (score et conseil, cercle et jauge, Session et Exercices).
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
const DUREE = 4.2;
const MANETTE = new Path2D("M70,18 H200 C238,18 256,40 264,76 L278,146 C283,174 266,186 248,181 C231,176 218,158 206,143 H64 C52,158 39,176 22,181 C4,186 -13,174 -8,146 L6,76 C14,40 32,18 70,18 Z");

function lisse(a) { return a * a * (3 - 2 * a); }
function mel(p, q, a) { return [p[0] + (q[0] - p[0]) * a, p[1] + (q[1] - p[1]) * a]; }

/** Position du stick (x, y vers le haut) à l'instant t de la boucle : centre → 11 h → 2e saut → cancel vers 7 h. */
export function stickGeste(t) {
  const c = [0, 0], d = [-0.475, 0.823], k = [-0.5, -0.866];
  if (t < 0.75) return c;
  if (t < 1.05) return mel(c, d, lisse((t - 0.75) / 0.3));
  if (t < 1.32) return d;
  if (t < 1.42) return mel(d, k, lisse((t - 1.32) / 0.1));
  if (t < 2.4) return k;
  if (t < 2.8) return mel(k, c, lisse((t - 2.4) / 0.4));
  return c;
}

/** Étape de l'animation : [numéro affiché, légende] (textes en français, traduits au dessin). */
export function etapeGeste(t) {
  if (t >= 2.8) return ["", "Et on recommence…"];
  if (t >= 1.44) return ["5/5", "Cancel : tire le stick vers le bas, tout de suite"];
  if (t >= 1.32) return ["4/5", "2e saut : le flip part en diagonale"];
  if (t >= 1.05) return ["3/5", "Stick posé dans la zone verte, stable"];
  if (t >= 0.6) return ["2/5", "1er saut court, puis stick en diagonale (11 h ou 1 h)"];
  return ["1/5", "Tiens le boost dès le départ"];
}

function secteur(ctx, cx, cy, a1, a2, r0, r1, coul) {
  // angles en degrés, dans le sens horaire depuis le haut
  const rad = (a) => ((a - 90) * Math.PI) / 180;
  ctx.beginPath();
  ctx.arc(cx, cy, r1, rad(a1), rad(a2));
  ctx.arc(cx, cy, r0, rad(a2), rad(a1), true);
  ctx.closePath();
  ctx.fillStyle = css(coul);
  ctx.fill();
}

/** Dessine l'animation dans `rect` (proportions 560 × 300 gardées), à l'instant `secondes`. */
export function dessinerGeste(ctx, polices, rect, secondes) {
  const t = ((secondes % DUREE) + DUREE) % DUREE;
  const s = Math.min(rect.width / 560, rect.height / 300);
  const ox = rect.centerx - 280 * s, oy = rect.centery - 150 * s;
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(s, s);
  draw.rect(ctx, PANNEAU, new Rect(0, 0, 560, 300), 0, 12);
  const p12 = polices.get(12), p11 = polices.get(11), p10g = polices.get(10, true);
  texte(ctx, p12, tr("Ta manette, vue de dessus"), TEXTE_DOUX, [150, 14], "midtop");
  texte(ctx, p12, tr("Ce que l'analyseur voit"), TEXTE_DOUX, [430, 14], "midtop");

  const st = stickGeste(t);
  const boost = t > 0.3 && t < 2.6;
  const saut = (t > 0.6 && t < 0.72) || (t > 1.32 && t < 1.44);
  const geste = t > 0.75 && t < 2.8;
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
  const fondu = t < 3.4 ? 1 : Math.max(0, 1 - (t - 3.4) / 0.8);
  const trace = (a, b, coul) => {
    if (t < a) return;
    const fin = Math.min(t, b), pts = [];
    for (let i = 0; i <= 24; i++) pts.push(vers(stickGeste(a + ((fin - a) * i) / 24)));
    ctx.globalAlpha = fondu;
    draw.lines(ctx, coul, false, pts, 3);
    ctx.globalAlpha = 1;
  };
  trace(0.6, 1.32, JAUNE);
  trace(1.32, 2.2, ROSE);
  if (t >= 1.32 && fondu > 0) {
    const e = vers(stickGeste(1.32));
    ctx.globalAlpha = fondu;
    etoile(ctx, JAUNE, e, 9);
    texte(ctx, polices.get(12, true), "−30°", VERT, [e[0] - 14, e[1] + 4], "midright");
    if (t >= 1.44) croix(ctx, ROUGE, vers(stickGeste(1.5)), 6, 3);
    ctx.globalAlpha = 1;
  }
  draw.circle(ctx, TEXTE, vers(st), 6);

  // légende de l'étape
  const [num, legende] = etapeGeste(t);
  if (num) texte(ctx, polices.get(13, true), num, VERT, [18, 278], "midleft");
  texte(ctx, polices.get(14), tr(legende), TEXTE, [60, 278], "midleft");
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
      const hAnim = Math.min(contenu.height, Math.trunc((contenu.width * 300) / 560), 300 * 1.7);
      const zoneAnim = new Rect(0, 0, (hAnim * 560) / 300, hAnim);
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
