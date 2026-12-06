// Onglet Session : chiffres clés, nuage des points de flip, gauche/droite, évolution.

import * as geo from "./geometrie.js";
import * as vueStick from "./vue_stick.js";
import { DOUBLE_SAUT, FLIP } from "./detection.js";
import { LIGNE, ORANGE, PANNEAU, ROUGE, TEXTE, TEXTE_DOUX, VERT, Rect, draw, rond, texte } from "./theme.js";
import { fx, sx } from "./outils.js";
import { tr, trf } from "./langue.js";

export const NB_GRAPHE = 30;

export function couleurScore(score) {
  return score >= 80 ? VERT : score >= 50 ? ORANGE : ROUGE;
}

export function niv(valeur, bon, limite) {
  if (valeur === null || valeur === undefined) return TEXTE_DOUX;
  return valeur <= bon ? VERT : valeur <= limite ? ORANGE : ROUGE;
}

export function nivAvance(valeur, conf) {
  if (valeur === null || valeur === undefined) return TEXTE_DOUX;
  const an = conf.analyse;
  return valeur >= an.avance_bon_min_ms ? VERT : valeur >= an.avance_limite_ms ? ORANGE : ROUGE;
}

function fmt(st, unite = "", dec = 0) {
  if (st === null || st === undefined) return ["—", ""];
  return [`${fx(st.moyenne, dec)}${unite}`, `± ${fx(st.ecart_type, dec)}${unite}`];
}

export function dessiner(ctx, rect, conf, polices, tentatives, b, modeMatch) {
  const sp = conf.speedflip, an = conf.analyse;
  const marge = 12;

  const hTuile = Math.max(78, Math.trunc(rect.height * 0.13));
  const tuiles = [];
  const zones = {};
  tuiles.push(["Tentatives", `${b.n}`, modeMatch ? tr("en mode match") : tr("cette série"), TEXTE]);
  tuiles.push(["Réussite", b.n ? `${fx(b.taux)} %` : "—", `${b.reussites}/${b.n} ` + trf("(score ≥ {s})", { s: conf.session.seuil_reussite }),
    b.taux >= 70 ? VERT : b.taux >= 40 ? ORANGE : b.n ? ROUGE : TEXTE_DOUX]);
  tuiles.push(["Série réussie", `${b.serie_actuelle}`, trf("record : {n}", { n: b.meilleure_serie }), b.serie_actuelle >= 3 ? VERT : TEXTE]);
  let [v, e] = fmt(b.score_10);
  tuiles.push(["Score · 10 dern.", v, e, b.score_10 ? couleurScore(b.score_10.moyenne) : TEXTE_DOUX]);
  [v, e] = fmt(b.angle_10, "°");
  const okAngle = b.angle_10 && sp.angle_ideal_min <= b.angle_10.moyenne && b.angle_10.moyenne <= sp.angle_ideal_max;
  tuiles.push(["|Angle| · 10 dern.", v, e, okAngle ? VERT : b.angle_10 ? ORANGE : TEXTE_DOUX]);
  [v, e] = fmt(b.cancel_10, " ms");
  tuiles.push(["Cancel · 10 dern.", v, e, niv(b.cancel_10 ? b.cancel_10.moyenne : null, an.cancel_ideal_max_ms, an.cancel_limite_ms)]);
  [v, e] = fmt(b.avance_10, " ms");
  if (b.avance_10) v = `${sx(b.avance_10.moyenne)} ms`;
  tuiles.push(["Avance cancel", v, e, nivAvance(b.avance_10 ? b.avance_10.moyenne : null, conf)]);
  const larg = (rect.width - marge * (tuiles.length - 1)) / tuiles.length;
  const dispo = larg - 20;
  let tLib = Math.max(12, Math.trunc(hTuile * 0.17));
  for (const tu of tuiles) tu[0] = tr(tu[0]);
  while (tLib > 10 && Math.max(...tuiles.flatMap((tu) => [tu[0], tu[2]].map((s) => polices.get(tLib).size(s)[0]))) > dispo) tLib -= 1;
  let tVal = Math.max(20, Math.trunc(hTuile * 0.36));
  while (tVal > 14 && Math.max(...tuiles.map((tu) => polices.get(tVal, true).size(tu[1])[0])) > dispo) tVal -= 1;
  const pLib = polices.get(tLib), pVal = polices.get(tVal, true);
  tuiles.forEach(([lib, val, sous, coul], i) => {
    const r = new Rect(rect.left + i * (larg + marge), rect.top, larg, hTuile);
    draw.rect(ctx, PANNEAU, r, 0, 12);
    texte(ctx, pLib, lib, TEXTE_DOUX, [r.left + 12, r.top + 8]);
    texte(ctx, pVal, val, coul, [r.left + 12, r.centery + 2], "midleft");
    texte(ctx, pLib, sous, TEXTE_DOUX, [r.left + 12, r.bottom - 8], "bottomleft");
  });

  zones.tuiles = new Rect(rect.left, rect.top, rect.width, hTuile);
  const hautMilieu = Math.trunc((rect.height - hTuile - 2 * marge) * 0.56);
  const milieu = new Rect(rect.left, rect.top + hTuile + marge, rect.width, hautMilieu);
  const nuageR = new Rect(milieu.left, milieu.top, Math.min(milieu.height, Math.trunc(milieu.width * 0.5)), milieu.height);
  nuage(ctx, nuageR, conf, polices, tentatives, b);
  const lDroite = milieu.right - nuageR.right - marge;
  const hGd = Math.trunc((milieu.height - marge) * 0.6);
  const gd = new Rect(nuageR.right + marge, milieu.top, lDroite, hGd);
  gaucheDroite(ctx, gd, conf, polices, b);
  const rp = new Rect(gd.left, gd.bottom + marge, lDroite, milieu.bottom - gd.bottom - marge);
  preOrientation(ctx, rp, conf, polices, b);
  Object.assign(zones, { nuage: nuageR, gauche_droite: gd, pre_orientation: rp });

  const bas = new Rect(rect.left, milieu.bottom + marge, rect.width, rect.bottom - milieu.bottom - marge);
  const l3 = (bas.width - 2 * marge) / 3;
  const derniers = tentatives.slice(-NB_GRAPHE);
  const seuil = conf.session.seuil_reussite;
  graphe(ctx, new Rect(bas.left, bas.top, l3, bas.height), polices, "Score",
    derniers.map((t) => [t.analyse.score, couleurScore(t.analyse.score)]), 0, 100, [seuil, 100]);
  graphe(ctx, new Rect(bas.left + l3 + marge, bas.top, l3, bas.height), polices, "|Angle| du flip (°)",
    derniers.map((t) => [t.type === FLIP ? Math.abs(t.angle2) : null,
      sp.angle_ideal_min <= Math.abs(t.angle2) && Math.abs(t.angle2) <= sp.angle_ideal_max ? VERT : ORANGE]),
    0, 90, [sp.angle_ideal_min, sp.angle_ideal_max]);
  graphe(ctx, new Rect(bas.left + 2 * (l3 + marge), bas.top, l3, bas.height), polices, "Temps de cancel (ms)",
    derniers.map((t) => [t.analyse.v.cancel_ms ?? null, niv(t.analyse.v.cancel_ms, an.cancel_ideal_max_ms, an.cancel_limite_ms)]),
    0, Math.max(200, an.cancel_limite_ms * 1.6), [0, an.cancel_ideal_max_ms]);
  zones.graphes = bas;
  return zones;   // zones des panneaux (infobulles de l'aide)
}

// ----------------------------------------------------------------------------
function nuage(ctx, rect, conf, polices, tentatives, b) {
  draw.rect(ctx, PANNEAU, rect, 0, 12);
  const pTitre = polices.get(Math.max(16, Math.min(18, Math.floor(rect.height / 20))), true);
  texte(ctx, pTitre, tr("Points de flip (2e saut)"), TEXTE, [rect.left + 14, rect.top + 10]);
  const haut = pTitre.get_linesize() + 14;
  const rayon = Math.trunc(Math.min(rect.width, rect.height - haut) / 2 / vueStick.ECHELLE_EXT);
  const cx = rect.centerx, cy = rect.top + haut + Math.floor((rect.height - haut) / 2);
  const ecran = (x, y) => geo.versEcran(x, y, cx, cy, rayon);
  const point = (t) => {
    const amp = geo.amplitude(t.x2, t.y2);
    const f = amp > 1 ? 1 / amp : 1;
    return ecran(t.x2 * f, t.y2 * f);
  };

  vueStick.fond(ctx, ecran, cx, cy, rayon, conf, polices);

  for (const cote of ["gauche", "droite"]) {
    const st = b.par_cote?.[cote]?.angle ?? null;
    if (st) {
      const a = cote === "gauche" ? -st.moyenne : st.moyenne;
      draw.line(ctx, TEXTE_DOUX, [cx, cy], ecran(...geo.pointPolaire(a, 1.0)), 1);
    }
  }

  const rPt = Math.max(4, Math.floor(rayon / 28));
  for (const t of tentatives) {
    const p = point(t);
    if (t.type === DOUBLE_SAUT) draw.circle(ctx, ROUGE, [Math.trunc(p[0]), Math.trunc(p[1])], rPt, 2);
    else draw.circle(ctx, couleurScore(t.analyse.score), [Math.trunc(p[0]), Math.trunc(p[1])], rPt);
  }
  if (tentatives.length) {
    const t = tentatives[tentatives.length - 1];
    rond(ctx, TEXTE, point(t), rPt + 3);
    draw.circle(ctx, couleurScore(t.analyse.score), point(t).map(Math.trunc), rPt);
  } else {
    texte(ctx, polices.get(14), tr("aucune tentative"), TEXTE_DOUX, [cx, cy + Math.floor(rayon / 2)], "center");
  }
}

function gaucheDroite(ctx, rect, conf, polices, b) {
  draw.rect(ctx, PANNEAU, rect, 0, 12);
  const lsCible = (rect.height - 16) / 9;
  const taille = Math.max(10, Math.min(17, Math.trunc(lsCible / 1.55)));
  const pTitre = polices.get(taille + 1, true);
  const p = polices.get(taille);
  const ls = Math.trunc(Math.min(p.get_linesize() * 1.25, lsCible));
  const x = rect.left + 16;
  let y = rect.top + 8;
  texte(ctx, pTitre, tr("Gauche / droite"), TEXTE, [x, y]);
  y += Math.min(pTitre.get_linesize() + 4, ls);
  const cg = rect.left + rect.width * 0.55;
  const cd = rect.left + rect.width * 0.85;
  texte(ctx, p, tr("à gauche (11 h)"), TEXTE_DOUX, [cg, y], "midtop");
  texte(ctx, p, tr("à droite (1 h)"), TEXTE_DOUX, [cd, y], "midtop");
  y += ls;
  draw.line(ctx, LIGNE, [x, y - 4], [rect.right - 16, y - 4], 1);
  const sp = conf.speedflip, an = conf.analyse;

  const cellule = (cote, cle) => {
    const d = b.par_cote ? b.par_cote[cote] : null;
    if (!d || d.n === 0) return ["—", TEXTE_DOUX];
    if (cle === "n") return [String(d.n), TEXTE];
    if (cle === "taux") return [`${fx(d.taux)} %`, d.taux >= 70 ? VERT : d.taux >= 40 ? ORANGE : ROUGE];
    if (cle === "stable") return [`${fx(d.stable)} %`, d.stable >= 70 ? VERT : d.stable >= 40 ? ORANGE : ROUGE];
    const st = d[cle];
    if (st === null) return ["—", TEXTE_DOUX];
    if (cle === "score") return [`${fx(st.moyenne)} ± ${fx(st.ecart_type)}`, couleurScore(st.moyenne)];
    if (cle === "angle") {
      const ok = sp.angle_ideal_min <= st.moyenne && st.moyenne <= sp.angle_ideal_max;
      return [`${fx(st.moyenne)}° ± ${fx(st.ecart_type)}`, ok ? VERT : ORANGE];
    }
    if (cle === "avance") return [`${sx(st.moyenne)} ± ${fx(st.ecart_type)} ms`, nivAvance(st.moyenne, conf)];
    return [`${fx(st.moyenne)} ± ${fx(st.ecart_type)} ms`, niv(st.moyenne, an.cancel_ideal_max_ms, an.cancel_limite_ms)];
  };

  for (const [lib, cle] of [["Flips", "n"], ["Réussite", "taux"], ["Score moyen", "score"], ["|Angle| moyen", "angle"],
    ["Cancel moyen", "cancel"], ["Avance du cancel", "avance"], ["Stick stable au 2e appui", "stable"]]) {
    texte(ctx, p, tr(lib), TEXTE_DOUX, [x, y]);
    for (const [cote, cx] of [["gauche", cg], ["droite", cd]]) {
      const [val, coul] = cellule(cote, cle);
      texte(ctx, p, val, coul, [cx, y], "midtop");
    }
    y += ls;
  }
  const pNote = polices.get(Math.max(11, taille - 2));
  if (y + pNote.get_linesize() < rect.bottom - 4) {
    texte(ctx, pNote, tr("± = écart-type : plus il est petit, plus tu es régulier."), TEXTE_DOUX, [x, y]);
  }
}

function preOrientation(ctx, rect, conf, polices, b) {
  draw.rect(ctx, PANNEAU, rect, 0, 12);
  const lsCible = (rect.height - 14) / 6.2;
  const taille = Math.max(10, Math.min(17, Math.trunc(lsCible / 1.55)));
  const pTitre = polices.get(taille + 1, true);
  const p = polices.get(taille);
  const ls = Math.trunc(Math.min(p.get_linesize() * 1.2, lsCible));
  const x = rect.left + 16;
  let y = rect.top + 8;
  texte(ctx, pTitre, tr("Pré-orientation (flips)"), TEXTE, [x, y]);
  y += Math.min(pTitre.get_linesize() + 2, ls);
  const sp = conf.speedflip, an = conf.analyse;
  const colonnes = [["Flips", 0.42], ["Score", 0.57], ["|Angle|", 0.73], ["Cancel", 0.89]];
  for (const [lib, f] of colonnes) texte(ctx, p, tr(lib), TEXTE_DOUX, [rect.left + rect.width * f, y], "midtop");
  y += ls;
  draw.line(ctx, LIGNE, [x, y - 3], [rect.right - 16, y - 3], 1);
  const lignes = [["Sans", "sans"], ["Avec", "avec"], ["  · horizontale", "horizontale"], ["  · vers le bas", "bas"]];
  const po = b.pre_orientation || {};
  for (const [lib, cle] of lignes) {
    if (y + p.get_linesize() > rect.bottom - 2) break;
    const d = po[cle];
    texte(ctx, p, tr(lib), lib.startsWith(" ") ? TEXTE_DOUX : TEXTE, [x, y]);
    let cellules;
    if (!d || d.n === 0) cellules = [[d ? "0" : "—", TEXTE_DOUX], ["—", TEXTE_DOUX], ["—", TEXTE_DOUX], ["—", TEXTE_DOUX]];
    else {
      const sc = d.score, ang = d.angle, ca = d.cancel;
      cellules = [[String(d.n), TEXTE], [fx(sc.moyenne), couleurScore(sc.moyenne)],
        [`${fx(ang.moyenne)}°`, sp.angle_ideal_min <= ang.moyenne && ang.moyenne <= sp.angle_ideal_max ? VERT : ORANGE],
        ca ? [`${fx(ca.moyenne)} ms`, niv(ca.moyenne, an.cancel_ideal_max_ms, an.cancel_limite_ms)] : ["—", TEXTE_DOUX]];
    }
    cellules.forEach(([val, coul], i) => texte(ctx, p, val, coul, [rect.left + rect.width * colonnes[i][1], y], "midtop"));
    y += ls;
  }
}

export function graphe(ctx, rect, polices, titre, points, ymin, ymax, bande = null) {
  draw.rect(ctx, PANNEAU, rect, 0, 12);
  const pTitre = polices.get(Math.max(14, Math.min(18, Math.floor(rect.height / 12))), true);
  const p = polices.get(Math.max(11, Math.min(14, Math.floor(rect.height / 16))));
  texte(ctx, pTitre, tr(titre), TEXTE, [rect.left + 14, rect.top + 8]);
  const zone = new Rect(rect.left + 40, rect.top + 14 + pTitre.get_linesize(), rect.width - 54, rect.height - 26 - pTitre.get_linesize());
  if (zone.height < 20) return;
  const Y = (v) => zone.bottom - ((Math.max(ymin, Math.min(ymax, v)) - ymin) / (ymax - ymin)) * zone.height;

  if (bande) {
    const b0 = Y(bande[1]), b1 = Y(bande[0]);
    draw.rect(ctx, [80, 200, 120, 40], new Rect(zone.left, b0, zone.width, Math.max(1, Math.trunc(b1 - b0))));
  }
  for (const v of [ymin, (ymin + ymax) / 2, ymax]) {
    draw.line(ctx, LIGNE, [zone.left, Y(v)], [zone.right, Y(v)], 1);
    texte(ctx, p, fx(v), TEXTE_DOUX, [zone.left - 6, Y(v)], "midright");
  }
  if (!points.length) return;
  const pas = zone.width / Math.max(1, NB_GRAPHE - 1);
  let prec = null;
  points.forEach(([v, coul], i) => {
    if (v === null || v === undefined) {
      prec = null;
      return;
    }
    const pt = [zone.left + i * pas, Y(v)];
    if (prec) draw.line(ctx, TEXTE_DOUX, prec, pt, 1);
    draw.circle(ctx, coul, [Math.trunc(pt[0]), Math.trunc(pt[1])], 4);
    prec = pt;
  });
}
