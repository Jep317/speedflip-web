// Petites démos animées des exercices, dessinées dans la première infobulle de chaque
// exercice (visite.js). Chaque démo tourne en boucle, au ralenti, dans un cadre 440 × 190.

import { BLEU, FOND, JAUNE, LIGNE, ORANGE, PANNEAU, ROUGE, TEXTE, TEXTE_DOUX, VERT, Rect, css, draw, etoile, croix, texte } from "./theme.js";
import { tr } from "./langue.js";
import { secteur } from "./ecran_presentation.js";

const ROSE = [255, 110, 170];
const CENTRE = [0, 0], DIAG = [-0.475, 0.823], BAS = [-0.5, -0.866], OPPOSE = [0.5, 0.05];

function lisse(a) { return a * a * (3 - 2 * a); }
function mel(p, q, a) { return [p[0] + (q[0] - p[0]) * a, p[1] + (q[1] - p[1]) * a]; }

/** Position par morceaux : `cles` = [[t, position], ...], interpolation douce entre deux clés. */
function chemin(cles, t) {
  if (t <= cles[0][0]) return cles[0][1];
  for (let i = 1; i < cles.length; i++) {
    const [t1, p1] = cles[i];
    const [t0, p0] = cles[i - 1];
    if (t <= t1) return t1 === t0 ? p1 : mel(p0, p1, lisse((t - t0) / (t1 - t0)));
  }
  return cles[cles.length - 1][1];
}

function cercle(ctx, cx, cy, R, allume = false) {
  for (const [a1, a2] of [[-90, -45], [-15, 15], [45, 90]]) secteur(ctx, cx, cy, a1, a2, R / 2, R, [235, 80, 80, 30]);
  for (const [a1, a2] of [[-45, -15], [15, 45]]) secteur(ctx, cx, cy, a1, a2, R / 2, R, allume ? [80, 200, 120, 230] : [80, 200, 120, 70]);
  ctx.beginPath();
  ctx.arc(cx, cy, R, Math.PI / 6, (5 * Math.PI) / 6);
  ctx.closePath();
  ctx.fillStyle = css([80, 160, 255, 40]);
  ctx.fill();
  draw.circle(ctx, LIGNE, [cx, cy], R, 2);
  ctx.setLineDash([3, 3]);
  draw.circle(ctx, TEXTE_DOUX, [cx, cy], R / 2, 1);
  ctx.setLineDash([]);
}

function trace(ctx, cles, a, b, t, vers, coul, epaisseur = 3) {
  if (t < a) return;
  const fin = Math.min(t, b), pts = [];
  for (let i = 0; i <= 24; i++) pts.push(vers(chemin(cles, a + ((fin - a) * i) / 24)));
  draw.lines(ctx, coul, false, pts, epaisseur);
}

/** Boutons A (saut) et B (boost) allumés ou non, en ligne à partir de (x, y). */
function boutons(ctx, polices, x, y, saut, boost) {
  const p = polices.get(11, true), pl = polices.get(11);
  if (boost !== null) {
    draw.circle(ctx, boost ? ORANGE : [52, 57, 70], [x, y], 10);
    texte(ctx, p, "B", FOND, [x, y], "center");
    texte(ctx, pl, tr("Boost"), boost ? ORANGE : TEXTE_DOUX, [x + 15, y], "midleft");
    x += 80;
  }
  draw.circle(ctx, saut ? VERT : [52, 57, 70], [x, y], 10);
  texte(ctx, p, "A", FOND, [x, y], "center");
  texte(ctx, pl, tr("Saut"), saut ? VERT : TEXTE_DOUX, [x + 15, y], "midleft");
}

const dans = (t, a, b) => t >= a && t < b;

// --- Feu vert ------------------------------------------------------------------------
function feuVert(ctx, polices, t) {
  t %= 6.5;
  const cles = [[1.0, CENTRE], [1.8, DIAG], [4.6, DIAG], [5.3, CENTRE]];
  const cx = 95, cy = 100, R = 70, vers = (p) => [cx + p[0] * R, cy - p[1] * R];
  const allume = dans(t, 2.5, 4.2);
  cercle(ctx, cx, cy, R, allume);
  trace(ctx, cles, 2.9, 3.5, t, vers, JAUNE);
  if (dans(t, 3.2, 6.0)) etoile(ctx, JAUNE, vers(DIAG), 8);
  draw.circle(ctx, TEXTE, vers(chemin(cles, t)), 5);
  const pG = polices.get(20, true), p = polices.get(14);
  let titre, coul, txt;
  if (t < 1.8) [titre, coul, txt] = [tr("Pose le stick…"), TEXTE_DOUX, tr("dans la zone diagonale")];
  else if (t < 2.5) [titre, coul, txt] = [tr("Immobile…"), TEXTE_DOUX, tr("la zone va s'allumer")];
  else if (t < 3.2) [titre, coul, txt] = [tr("FEU VERT !"), VERT, tr("saute maintenant")];
  else [titre, coul, txt] = [tr("RÉUSSI"), VERT, tr("saut pendant le feu")];
  texte(ctx, pG, titre, coul, [200, 60], "topleft");
  texte(ctx, p, txt, TEXTE_DOUX, [200, 88], "topleft");
  boutons(ctx, polices, 210, 140, dans(t, 3.2, 3.5), null);
}

// --- Pose, saute, tire -------------------------------------------------------------------
function poseSauteTire(ctx, polices, t) {
  t %= 8;
  const cles = [[0.9, CENTRE], [1.5, DIAG], [4.4, DIAG], [4.8, BAS], [6.4, BAS], [6.9, CENTRE]];
  const cx = 95, cy = 100, R = 70, vers = (p) => [cx + p[0] * R, cy - p[1] * R];
  cercle(ctx, cx, cy, R);
  trace(ctx, cles, 0.6, 3.9, t, vers, JAUNE);
  trace(ctx, cles, 3.9, 5.2, t, vers, ROSE);
  if (dans(t, 3.9, 7.6)) etoile(ctx, JAUNE, vers(DIAG), 8);
  if (dans(t, 4.8, 7.6)) croix(ctx, ROUGE, vers(BAS), 5, 3);
  draw.circle(ctx, TEXTE, vers(chemin(cles, t)), 5);
  // quatre voyants
  const libs = ["1er saut", "Pose", "2e saut", "Tire"];
  const faits = [t >= 0.6, t >= 3.4, t >= 3.9, t >= 4.8];
  const p = polices.get(12, true);
  libs.forEach((lib, i) => {
    const r = new Rect(190 + i * 60, 46, 52, 34);
    const actif = faits[i] && t < 7.6;
    draw.rect(ctx, actif ? VERT : FOND, r, 0, 8);
    if (i === 1 && !faits[1] && dans(t, 1.5, 3.4)) {
      const f = (t - 1.5) / 1.9;
      draw.rect(ctx, JAUNE, new Rect(r.left, r.top, Math.max(2, r.width * f), r.height), 0, 8);
    }
    draw.rect(ctx, LIGNE, r, 1, 8);
    texte(ctx, polices.get(11), tr(lib), actif ? FOND : TEXTE_DOUX, r.center, "center");
  });
  let txt = tr("1er saut, puis pose le stick en diagonale");
  if (t >= 1.5) txt = tr("Pose : reste immobile jusqu'au vert");
  if (t >= 3.4) txt = tr("Maintenant le 2e saut…");
  if (t >= 3.9) txt = tr("… et seulement après, tire vers le bas");
  if (t >= 4.8) txt = tr("RÉUSSI : posé, sauté, puis tiré");
  texte(ctx, p, txt, t >= 4.8 ? VERT : TEXTE, [190, 100], "topleft");
  boutons(ctx, polices, 200, 145, dans(t, 0.6, 0.85) || dans(t, 3.9, 4.15), null);
}

// --- Métronome ---------------------------------------------------------------------
function metronome(ctx, polices, t) {
  t %= 7;
  const temps = [[1.4, "Boost", ORANGE], [2.6, "Saut", VERT], [3.4, "Flip", JAUNE], [3.9, "Tirer", ROSE]];
  const cles = [[2.7, CENTRE], [3.2, DIAG], [3.85, DIAG], [4.1, BAS], [5.6, BAS], [6.1, CENTRE]];
  const cx = 80, cy = 108, R = 58, vers = (p) => [cx + p[0] * R, cy - p[1] * R];
  cercle(ctx, cx, cy, R);
  trace(ctx, cles, 2.6, 3.4, t, vers, JAUNE);
  trace(ctx, cles, 3.4, 4.6, t, vers, ROSE);
  draw.circle(ctx, TEXTE, vers(chemin(cles, t)), 5);
  // barre de la mesure : 0,8 s → 4,6 s
  const x0 = 170, x1 = 420, y = 62;
  const xDe = (s) => x0 + ((s - 0.8) / 3.8) * (x1 - x0);
  draw.rect(ctx, FOND, new Rect(x0, y - 10, x1 - x0, 20), 0, 6);
  temps.forEach(([s, lib, coul], i) => {
    const x = xDe(s), passe = t >= s;
    draw.rect(ctx, passe ? coul : LIGNE, new Rect(x - 2, y - 10, 4, 20));
    texte(ctx, polices.get(11, true), `${i + 1}`, passe ? coul : TEXTE_DOUX, [x, y - 14], "midbottom");
    texte(ctx, polices.get(11), tr(lib), passe ? coul : TEXTE_DOUX, [x, y + (i % 2 ? 26 : 14)], "midtop");
    if (passe && t < 6.2) draw.polygon(ctx, coul, [[x - 5, y + 10], [x + 5, y + 10], [x, y + 3]]);
  });
  if (dans(t, 0.8, 4.6)) draw.line(ctx, TEXTE, [xDe(t), y - 14], [xDe(t), y + 14], 2);
  const p = polices.get(13);
  texte(ctx, p, t < 4.6 ? tr("Un son par temps : joue l'action sur le son") : tr("Tous les temps dans la tolérance : RÉUSSI"), t < 4.6 ? TEXTE : VERT, [170, 112], "topleft");
  boutons(ctx, polices, 180, 152, dans(t, 2.6, 2.8) || dans(t, 3.4, 3.6), dans(t, 1.4, 5.8));
}

// --- Calque ----------------------------------------------------------------------------
function calque(ctx, polices, t) {
  t %= 7;
  const ideal = [[0, CENTRE], [0.6, OPPOSE], [1.3, DIAG], [1.6, DIAG], [1.9, BAS]];
  const cles = [[1.0, CENTRE], [2.0, [0.46, 0.1]], [3.2, [-0.42, 0.8]], [3.6, [-0.44, 0.84]], [4.1, [-0.46, -0.82]], [5.8, [-0.46, -0.82]], [6.3, CENTRE]];
  const cx = 95, cy = 100, R = 70, vers = (p) => [cx + p[0] * R, cy - p[1] * R];
  cercle(ctx, cx, cy, R);
  // fantôme
  ctx.globalAlpha = 0.45;
  ctx.setLineDash([5, 4]);
  trace(ctx, ideal, 0, 1.6, 9, vers, JAUNE, 6);
  trace(ctx, ideal, 1.6, 1.9, 9, vers, ROSE, 6);
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  etoile(ctx, [255, 215, 60, 120], vers(DIAG), 9, [0, 0, 0, 0]);
  trace(ctx, cles, 1.0, 3.6, t, vers, JAUNE);
  trace(ctx, cles, 3.6, 4.6, t, vers, ROSE);
  if (dans(t, 3.6, 6.6)) etoile(ctx, JAUNE, vers([-0.44, 0.84]), 8);
  draw.circle(ctx, TEXTE, vers(chemin(cles, t)), 5);
  const p = polices.get(14);
  let txt = tr("Suis le tracé fantôme avec le stick");
  if (t >= 3.6) txt = tr("Saut sur l'étoile, puis tire vers le bas");
  texte(ctx, p, txt, TEXTE, [190, 50], "topleft");
  if (t >= 4.4 && t < 6.6) {
    texte(ctx, polices.get(13), tr("Forme : 88 / 100 · appui sur l'étoile"), TEXTE_DOUX, [190, 78], "topleft");
    texte(ctx, polices.get(20, true), tr("RÉUSSI : 86 / 100"), VERT, [190, 100], "topleft");
  }
  boutons(ctx, polices, 200, 150, dans(t, 3.6, 3.85), null);
}

const DEMOS = { feu_vert: feuVert, pose_saute_tire: poseSauteTire, metronome, calque };

export function existe(cle) {
  return cle in DEMOS;
}

/** Démo de l'exercice `cle` dans `rect` (proportions 440 × 190), à l'instant `secondes`. */
export function dessinerDemo(ctx, polices, cle, rect, secondes) {
  const s = Math.min(rect.width / 440, rect.height / 190);
  ctx.save();
  ctx.translate(rect.centerx - 220 * s, rect.centery - 95 * s);
  ctx.scale(s, s);
  draw.rect(ctx, PANNEAU, new Rect(0, 0, 440, 190), 0, 10);
  draw.rect(ctx, LIGNE, new Rect(0, 0, 440, 190), 1, 10);
  texte(ctx, polices.get(11, true), tr("DÉMO"), BLEU, [430, 10], "topright");
  DEMOS[cle](ctx, polices, secondes);
  ctx.restore();
}
