// Mesures d'une tentative.

import * as geo from "./geometrie.js";

/** Dernière entrée connue à l'instant donné (l'état ne change qu'aux entrées). */
export function entreeA(t, instant) {
  let trouve = null;
  for (const e of t.entrees) {
    if (e.t > instant) break;
    trouve = e;
  }
  return trouve;
}

/** Première entrée après le 2e saut où le stick passe sous -seuil_y (cancel validé). */
export function pointCancel(t, seuilY) {
  if (t.t2 === null || t.t2 === undefined) return null;
  for (const e of t.entrees) {
    if (e.t >= t.t2 && e.y < -seuilY) return e;
  }
  return null;
}

/** Instant (s) où le stick commence à redescendre nettement vers le cancel (voir l'appli Windows). */
export function debutDescente(t, conf) {
  if (t.t2 === null || t.t2 === undefined) return null;
  const an = conf.analyse;
  const pc = pointCancel(t, conf.speedflip.seuil_cancel_y);
  const fin = pc !== null ? pc.t : t.t2 + conf.match.cancel_tente_max_ms / 1000;
  const debut = t.t2 - an.avance_fenetre_avant_ms / 1000;
  const e0 = entreeA(t, debut);
  const fenetre = (e0 !== null ? [e0] : []).concat(t.entrees.filter((e) => debut < e.t && e.t <= fin));
  if (!fenetre.length) return null;
  let haut = -Infinity;
  for (const e of fenetre) haut = Math.max(haut, e.y);
  if (haut < an.avance_y_min) return null;
  const limite = haut - an.avance_baisse_y;
  let dernierHaut = null;
  fenetre.forEach((e, i) => {
    if (e.t < fin && e.y >= limite) dernierHaut = i;
  });
  if (dernierHaut === null || dernierHaut + 1 >= fenetre.length) return null;
  const suivante = fenetre[dernierHaut + 1];
  return suivante.y < limite ? suivante.t : null;
}

/** Début de la descente du stick MOINS le 2e appui (ms). Négatif = anticipation. */
export function avanceCancelMs(t, conf) {
  const d = debutDescente(t, conf);
  return d === null ? null : (d - t.t2) * 1000;
}

/** Vitesse du stick juste avant `instant` : [chemin parcouru / s, variation de Y / s]
 * sur les `fenetreMs` précédentes (état constant entre deux entrées). */
export function vitesseStick(t, instant, fenetreMs) {
  const w = fenetreMs / 1000;
  const e0 = entreeA(t, instant - w);
  const pts = (e0 !== null ? [e0] : []).concat(t.entrees.filter((e) => instant - w < e.t && e.t <= instant));
  if (pts.length < 2) return [0, 0];
  let chemin = 0;
  for (let i = 1; i < pts.length; i++) chemin += Math.sqrt((pts[i].x - pts[i - 1].x) ** 2 + (pts[i].y - pts[i - 1].y) ** 2);
  return [chemin / w, (pts[pts.length - 1].y - pts[0].y) / w];
}

/** Pré-orientation : entre le 1er et le 2e saut, stick poussé vers le côté OPPOSÉ
 * au flip (|X| >= x_min). Technique voulue, pas une erreur. */
export function preOrientation(t, conf) {
  if (t.t2 === null || Math.abs(t.x2) < 0.05) return null;
  const po = conf.pre_orientation;
  const coteFlip = t.x2 > 0 ? 1 : -1;
  const e0 = entreeA(t, t.t1);
  const seq = (e0 !== null ? [e0] : []).concat(t.entrees.filter((e) => t.t1 < e.t && e.t < t.t2));
  let debut = null, fin = null, duree = 0;
  const points = [];
  seq.forEach((e, i) => {
    if (e.x * coteFlip > -po.x_min) return;
    const a = Math.max(e.t, t.t1);
    const b = i + 1 < seq.length ? seq[i + 1].t : t.t2;
    if (b <= a) return;
    debut = debut === null ? a : debut;
    fin = b;
    duree += b - a;
    points.push(e);
  });
  if (!points.length) return null;
  let fort = points[0];
  for (const e of points) if (e.x * e.x + e.y * e.y > fort.x * fort.x + fort.y * fort.y) fort = e;
  let yMin = Infinity;
  for (const e of points) yMin = Math.min(yMin, e.y);
  return {
    debut, fin, duree_ms: duree * 1000,
    angle: geo.angleDeg(fort.x, fort.y), amplitude: geo.amplitude(fort.x, fort.y),
    y_min: yMin, bas: yMin < po.y_bas, cote: coteFlip < 0 ? "droite" : "gauche",
  };
}
