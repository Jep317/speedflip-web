// Vue principale : cercle du stick (direct ou tentative).

import * as geo from "./geometrie.js";
import * as mesures from "./mesures.js";
import { BON, niveauAngle } from "./analyse.js";
import { COULEUR, zonesAngle } from "./jauges.js";
import { DOUBLE_SAUT, EN_COURS, FLIP } from "./detection.js";
import { FOND, JAUNE, LIGNE, ORANGE, PANNEAU, ROUGE, TEXTE, TEXTE_DOUX, VERT, ZONE_CANCEL, ZONE_IDEALE,
  avecAlpha, croix, draw, etoile, melange, rond, texte } from "./theme.js";
import { fx, g, sx } from "./outils.js";
import { tr, trf } from "./langue.js";

const HAUT_TITRE = 56;
const HAUT_LEGENDE = 70;
const ANNEAU_INT = 1.03;
const ANNEAU_EXT = 1.10;
const REPERE_EXT = 1.22;
const HEURES = 1.31;
export const COUL_PHASE_FLIP = JAUNE;
export const COUL_PHASE_CANCEL = [255, 95, 185];
const ALPHA_SECTEURS = 30;
export const ECHELLE_EXT = 1.36;

export function dessiner(ctx, rect, conf, polices, tentative, trainee, dernier, maintenant, fantome = null, precedentes = []) {
  draw.rect(ctx, PANNEAU, rect, 0, 12);
  const [cx, cy, rayon] = geometrieCercle(rect);
  const ecran = (x, y) => geo.versEcran(x, y, cx, cy, rayon);

  fond(ctx, ecran, cx, cy, rayon, conf, polices);
  legende(ctx, rect, conf, polices, rayon);
  anneauReperes(ctx, ecran, rayon, conf, tentative, precedentes, dernier);
  if (fantome !== null && fantome !== tentative) {
    dessinerFantome(ctx, ecran, fantome, rayon);
    texte(ctx, polices.get(Math.max(12, Math.floor(rayon / 16))), trf("fantôme : meilleure tentative (n° {n}, {score})", { n: fantome.numero, score: fantome.analyse.score }),
      [130, 130, 150], [rect.left + 16, rect.top + 14 + Math.max(17, Math.floor(rect.height / 24)) * 1.4]);
  }

  const titre = tentative === null ? tr("Stick gauche — en direct") : trf("Tentative n° {n}", { n: tentative.numero });
  texte(ctx, polices.get(Math.max(17, Math.floor(rect.height / 24)), true), titre, TEXTE, [rect.left + 16, rect.top + 12]);

  if (tentative !== null) {
    dessinerTentative(ctx, ecran, rect, tentative, conf, polices, rayon, cx, cy);
    if (dernier !== null) rond(ctx, TEXTE_DOUX, ecran(dernier.x, dernier.y), Math.max(4, Math.floor(rayon / 45)));
  } else if (dernier !== null) {
    direct(ctx, ecran, rect, conf, polices, rayon, trainee, dernier, maintenant, cx, cy);
  }
}

export function geometrieCercle(rect) {
  const dispo = rect.height - HAUT_TITRE - HAUT_LEGENDE;
  const rayon = Math.trunc(Math.min(rect.width * 0.36, dispo / 2 / ECHELLE_EXT));
  return [rect.centerx, rect.top + HAUT_TITRE + Math.floor(dispo / 2), rayon];
}

// ----------------------------------------------------------------------------
export function fond(ctx, ecran, cx, cy, rayon, conf, polices) {
  const zm = conf.jeu.zone_morte_dodge;
  const forme = conf.jeu.forme_zone_morte_dodge;
  const seuilCancel = conf.speedflip.seuil_cancel_y;

  for (const [a, b, niv] of zonesAngle(conf)) {
    const ext = pas(a, b).map((x) => ecran(...geo.pointPolaire(x, 1.0)));
    const inte = pas(a, b).reverse().map((x) => ecran(...bordZoneMorte(x, zm, forme)));
    draw.polygon(ctx, niv === BON ? ZONE_IDEALE : avecAlpha(COULEUR[niv], ALPHA_SECTEURS), [...ext, ...inte]);
  }
  const aLim = (Math.acos(Math.max(-1, Math.min(1, -seuilCancel))) * 180) / Math.PI;
  draw.polygon(ctx, ZONE_CANCEL, pas(aLim, 360 - aLim).map((a) => ecran(...geo.pointPolaire(a, 1.0))));

  draw.circle(ctx, LIGNE, [cx, cy], rayon, 2);
  draw.line(ctx, LIGNE, [cx - rayon, cy], [cx + rayon, cy], 1);
  draw.line(ctx, LIGNE, [cx, cy - rayon], [cx, cy + rayon], 1);
  anneau(ctx, ecran, conf);
  const pPetit = polices.get(Math.max(12, Math.floor(rayon / 16)));
  for (let h = 0; h < 12; h++) {
    const ang = h * 30;
    if (h >= 3 && h <= 9) draw.line(ctx, LIGNE, ecran(...geo.pointPolaire(ang, 1.0)), ecran(...geo.pointPolaire(ang, 1.05)), 2);
    texte(ctx, pPetit, String(h === 0 ? 12 : h), TEXTE_DOUX, ecran(...geo.pointPolaire(ang, HEURES)), "center");
  }

  const pts = [];
  for (let a = 0; a <= 360; a += 3) pts.push(ecran(...bordZoneMorte(a, zm, forme)));
  for (let i = 0; i + 1 < pts.length; i++) if (i % 4 < 2) draw.line(ctx, TEXTE_DOUX, pts[i], pts[i + 1], 2);
}

export function anneau(ctx, ecran, conf) {
  const zones = zonesAngle(conf);
  for (const [a, b, niv] of zones) {
    const n = Math.max(2, Math.trunc(b - a));
    const ext = pas(a, b, n).map((x) => ecran(...geo.pointPolaire(x, ANNEAU_EXT)));
    const inte = pas(a, b, n).reverse().map((x) => ecran(...geo.pointPolaire(x, ANNEAU_INT)));
    draw.polygon(ctx, melange(PANNEAU, COULEUR[niv], 0.7), [...ext, ...inte]);
  }
  for (const [a] of zones.slice(1)) {
    draw.line(ctx, PANNEAU, ecran(...geo.pointPolaire(a, ANNEAU_INT - 0.005)), ecran(...geo.pointPolaire(a, ANNEAU_EXT + 0.005)), 2);
  }
}

function triangle(ecran, rayon, angle) {
  const demi = ((0.07 / REPERE_EXT) * 180) / Math.PI;
  return [ecran(...geo.pointPolaire(angle, ANNEAU_EXT + 0.01)),
    ecran(...geo.pointPolaire(angle - demi, REPERE_EXT)),
    ecran(...geo.pointPolaire(angle + demi, REPERE_EXT))];
}

function anneauReperes(ctx, ecran, rayon, conf, t, precedentes, dernier) {
  const flips = precedentes.filter((p) => p.type === FLIP && Math.abs(p.angle2) <= 90);
  const n = flips.length;
  flips.forEach((p, i) => {
    const coul = melange(PANNEAU, TEXTE, 0.45 + (0.5 * (i + 1)) / n);
    const p0 = ecran(...geo.pointPolaire(p.angle2, ANNEAU_INT - 0.005));
    const p1 = ecran(...geo.pointPolaire(p.angle2, ANNEAU_EXT + 0.005));
    const ep = Math.max(2, Math.floor(rayon / 75));
    draw.line(ctx, FOND, p0, p1, ep + 2);
    draw.line(ctx, coul, p0, p1, ep);
  });

  if (dernier !== null) {
    const zm = conf.jeu.zone_morte_dodge, forme = conf.jeu.forme_zone_morte_dodge;
    if (geo.depasseZoneMorteDodge(dernier.x, dernier.y, zm, forme)) {
      draw.polygon(ctx, TEXTE_DOUX, triangle(ecran, rayon, geo.angleDeg(dernier.x, dernier.y)), 2);
    }
  }

  if (t !== null && t.t2 !== null && t.type === FLIP) {
    const a = t.angle2;
    const coul = COULEUR[niveauAngle(a, conf)];
    const p0 = ecran(...geo.pointPolaire(a, ANNEAU_INT - 0.02)), p1 = ecran(...geo.pointPolaire(a, REPERE_EXT));
    const ep = Math.max(4, Math.floor(rayon / 40));
    draw.line(ctx, FOND, p0, p1, ep + 4);
    draw.line(ctx, TEXTE, p0, p1, ep);
    const tri = triangle(ecran, rayon, a);
    draw.polygon(ctx, coul, tri);
    draw.polygon(ctx, FOND, tri, 2);
  }
}

function valeurAngle(ctx, rect, polices, rayon, cx, cy, lignes) {
  const pVal = polices.get(Math.max(26, Math.floor(rayon / 5)), true);
  const pInfo = polices.get(Math.max(14, Math.floor(rayon / 14)));
  const larg = Math.max(pVal.size(lignes[0][0])[0], ...lignes.slice(1).map(([l]) => pInfo.size(l)[0]));
  let x = cx + rayon * ECHELLE_EXT + 12;
  let y, ancre;
  if (x + larg <= rect.right - 16) {
    y = cy - rayon * 1.05;
    ancre = "topleft";
  } else {
    [x, y, ancre] = [rect.right - 16, rect.top + 10, "topright"];
  }
  const r = texte(ctx, pVal, lignes[0][0], lignes[0][1], [x, y], ancre);
  y = r.bottom - 2;
  for (const [l, coul] of lignes.slice(1)) y = texte(ctx, pInfo, l, coul, [x, y], ancre).bottom;
}

function cote(angle) {
  return angle < -0.5 ? tr("gauche") : angle > 0.5 ? tr("droite") : tr("tout droit");
}

function legende(ctx, rect, conf, polices, rayon) {
  const p = polices.get(Math.max(12, Math.floor(rayon / 16)));
  const zm = conf.jeu.zone_morte_dodge;
  const sc = conf.speedflip.seuil_cancel_y;
  const aMin = conf.speedflip.angle_ideal_min, aMax = conf.speedflip.angle_ideal_max;
  const ls = p.get_linesize();
  const y1 = rect.bottom - 12 - ls;
  const y2 = rect.bottom - 10;
  let x = rect.left + 16;
  for (const [coul, lib] of [[TEXTE_DOUX, trf("zone morte de dodge ({zm})", { zm: g(zm) })], [VERT, trf("flip idéal ({min}–{max}°)", { min: g(aMin), max: g(aMax) })],
    [[90, 140, 255], `cancel (Y < -${g(sc)})`]]) {
    const r = texte(ctx, p, lib, coul, [x + 18, y1], "bottomleft");
    draw.rect(ctx, coul, [x, r.centery - 6, 12, 12], 0, 3);
    x = r.right + 22;
  }
  x = rect.left + 16;
  const cy = y2 - Math.floor(ls / 2);
  pastilleNumero(ctx, polices, TEXTE, [x + 8, cy], 8, "1");
  x = texte(ctx, p, tr("1er saut"), TEXTE_DOUX, [x + 22, y2], "bottomleft").right + 16;
  pastilleNumero(ctx, polices, JAUNE, [x + 8, cy], 8, "2");
  x = texte(ctx, p, tr("2e saut"), TEXTE_DOUX, [x + 22, y2], "bottomleft").right + 16;
  croix(ctx, ROUGE, [x + 6, cy], 5, 3);
  x = texte(ctx, p, tr("cancel"), TEXTE_DOUX, [x + 18, y2], "bottomleft").right + 22;
  draw.line(ctx, COUL_PHASE_FLIP, [x, cy], [x + 18, cy], 4);
  x = texte(ctx, p, tr("1er → 2e saut"), TEXTE_DOUX, [x + 24, y2], "bottomleft").right + 14;
  draw.line(ctx, COUL_PHASE_CANCEL, [x, cy], [x + 18, cy], 4);
  x = texte(ctx, p, tr("2e saut → fin du cancel"), TEXTE_DOUX, [x + 24, y2], "bottomleft").right + 14;
  if (conf.affichage.trace_hors_phases !== "invisible") {
    pointilles(ctx, melange(PANNEAU, TEXTE_DOUX, 0.6), [[x, cy], [x + 18, cy]], 2, 4, 3);
    texte(ctx, p, tr("reste"), TEXTE_DOUX, [x + 24, y2], "bottomleft");
  }
}

function dessinerFantome(ctx, ecran, t, rayon) {
  const pts = t.entrees.filter((e) => e.t >= t.t1).map((e) => ecran(e.x, e.y));
  if (pts.length >= 2) draw.lines(ctx, [220, 220, 255, 70], false, pts, Math.max(4, Math.floor(rayon / 40)));
  if (t.t2 !== null) etoile(ctx, [255, 255, 255, 90], ecran(t.x2, t.y2), Math.max(9, Math.floor(rayon / 20)), [0, 0, 0, 0]);
}

/** Instants qui découpent le tracé : [1er saut, 2e saut, fin du cancel]. */
export function phases(t, conf) {
  if (t.t2 === null) return [t.t1, null, null];
  const seuil = conf.speedflip.seuil_cancel_y;
  const pc = mesures.pointCancel(t, seuil);
  if (pc === null || Math.abs(t.angle2) > conf.analyse.cote_min) {
    return [t.t1, t.t2, t.t2 + (1.5 * conf.analyse.cancel_limite_ms) / 1000];
  }
  const sortie = t.entrees.find((e) => e.t > pc.t && e.y >= -seuil);
  return [t.t1, t.t2, sortie ? sortie.t : Infinity];
}

export function pointilles(ctx, coul, pts, largeur, tiret = 6, trou = 6) {
  let pos = 0;
  const periode = tiret + trou;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const lg = Math.hypot(x1 - x0, y1 - y0);
    let d = 0;
    while (d < lg) {
      const phase = (pos + d) % periode;
      if (phase < tiret) {
        const fin = Math.min(lg, d + tiret - phase);
        const a = d / lg, b = fin / lg;
        draw.line(ctx, coul, [x0 + (x1 - x0) * a, y0 + (y1 - y0) * a], [x0 + (x1 - x0) * b, y0 + (y1 - y0) * b], largeur);
        d = fin;
      } else {
        d += periode - phase;
      }
    }
    pos += lg;
  }
}

/** Pastille numérotée du cercle : ① blanche = 1er saut (position du stick à l'appui, utile
 *  pour voir une pré-orientation avant le saut), ② jaune = 2e saut (point de flip). */
function pastilleNumero(ctx, polices, coul, p, r, chiffre) {
  draw.circle(ctx, FOND, [Math.trunc(p[0]), Math.trunc(p[1])], r + 3);
  rond(ctx, coul, p, r, FOND);
  texte(ctx, polices.get(Math.max(11, Math.floor(r * 1.4)), true), chiffre, FOND, [p[0], p[1] + 1], "center");
}

function dessinerTentative(ctx, ecran, rect, t, conf, polices, rayon, cx, cy) {
  const seuil = conf.speedflip.seuil_cancel_y;
  const w = Math.max(3, Math.floor(rayon / 60));
  const [t1, t2, finCancel] = phases(t, conf);
  const pointille = conf.affichage.trace_hors_phases !== "invisible";

  const phase = (instant) => {
    if (t2 !== null && t1 < instant && instant <= t2) return "flip";
    if (t2 !== null && t2 < instant && instant < finCancel) return "cancel";
    return "reste";
  };

  const morceaux = [];
  const es = t.entrees;
  for (let i = 0; i + 1 < es.length; i++) {
    const e0 = es[i], e1 = es[i + 1];
    const ph = phase(e1.t);
    const p0 = ecran(e0.x, e0.y), p1 = ecran(e1.x, e1.y);
    const der = morceaux[morceaux.length - 1];
    if (der && der[0] === ph) der[1].push(p1);
    else morceaux.push([ph, [p0, p1]]);
  }
  if (pointille) for (const [ph, pts] of morceaux) if (ph === "reste") pointilles(ctx, melange(PANNEAU, TEXTE_DOUX, 0.6), pts, 2);
  for (const [nom, coul] of [["flip", COUL_PHASE_FLIP], ["cancel", COUL_PHASE_CANCEL]]) {
    for (const [ph, pts] of morceaux) {
      if (ph === nom && pts.length >= 2) {
        draw.lines(ctx, FOND, false, pts, w + 4);
        draw.lines(ctx, coul, false, pts, w);
      }
    }
  }

  const debut = mesures.entreeA(t, t.t1);
  const rPastille = Math.max(9, Math.floor(rayon / 17));
  if (debut !== null) pastilleNumero(ctx, polices, TEXTE, ecran(debut.x, debut.y), rPastille, "1");
  const pc = mesures.pointCancel(t, seuil);
  if (pc !== null) croix(ctx, ROUGE, ecran(pc.x, pc.y), Math.max(6, Math.floor(rayon / 30)), Math.max(3, Math.floor(rayon / 70)));

  if (t.t2 !== null) {
    pastilleNumero(ctx, polices, JAUNE, ecran(t.x2, t.y2), rPastille, "2");
    if (t.type === FLIP) {
      const coul = COULEUR[niveauAngle(t.angle2, conf)];
      valeurAngle(ctx, rect, polices, rayon, cx, cy, [[`${sx(t.angle2)}°`, coul],
        [`${geo.angleVersHorloge(t.angle2)} · ${cote(t.angle2)}`, TEXTE_DOUX],
        [trf("amplitude {a}", { a: fx(t.amplitude2, 2) }), melange(PANNEAU, TEXTE_DOUX, 0.7)]]);
    } else if (t.type === DOUBLE_SAUT) {
      valeurAngle(ctx, rect, polices, rayon, cx, cy, [[tr("Double saut"), ROUGE],
        [trf("stick à {a} < zone morte {zm}", { a: fx(t.amplitude2, 2), zm: g(conf.jeu.zone_morte_dodge) }), TEXTE_DOUX]]);
    }
  } else if (t.type === EN_COURS) {
    valeurAngle(ctx, rect, polices, rayon, cx, cy, [[tr("1er saut…"), TEXTE]]);
  }
}

function direct(ctx, ecran, rect, conf, polices, rayon, trainee, dernier, maintenant, cx, cy) {
  const zm = conf.jeu.zone_morte_dodge;
  const forme = conf.jeu.forme_zone_morte_dodge;
  const duree = conf.affichage.trainee_ms / 1000;
  const pts = trainee.map((e) => [e.t, e.x, e.y]);
  if (!pts.length || pts[0][0] > maintenant - duree) {
    const ref = trainee.length ? trainee[0] : dernier;
    pts.unshift([maintenant - duree, ref.x, ref.y]);
  }
  pts.push([maintenant, dernier.x, dernier.y]);
  for (let i = 0; i + 1 < pts.length; i++) {
    const [, x0, y0] = pts[i], [t1, x1, y1] = pts[i + 1];
    const f = Math.max(0, Math.min(1, 1 - (maintenant - t1) / duree));
    draw.line(ctx, melange(PANNEAU, ORANGE, 0.25 + 0.75 * f), ecran(x0, y0), ecran(x1, y1), Math.max(2, Math.trunc(2 + 3 * f)));
  }

  const x = dernier.x, y = dernier.y;
  const flip = geo.depasseZoneMorteDodge(x, y, zm, forme);
  const ang = geo.angleDeg(x, y);
  const coul = flip ? COULEUR[niveauAngle(ang, conf)] : TEXTE_DOUX;
  rond(ctx, coul, ecran(x, y), Math.max(7, Math.floor(rayon / 22)));

  const amp = geo.amplitude(x, y);
  if (amp > 0.15) {
    const lignes = [[`${sx(ang)}°`, flip ? COULEUR[niveauAngle(ang, conf)] : TEXTE_DOUX],
      [`${geo.angleVersHorloge(ang)} · ${cote(ang)}`, TEXTE_DOUX],
      [trf("amplitude {a}", { a: fx(amp, 2) }), melange(PANNEAU, TEXTE_DOUX, 0.7)]];
    if (!flip) lignes.push([tr("2e saut ici = double saut"), ORANGE]);
    valeurAngle(ctx, rect, polices, rayon, cx, cy, lignes);
  } else {
    valeurAngle(ctx, rect, polices, rayon, cx, cy, [[tr("neutre"), TEXTE_DOUX]]);
  }
}

function pas(a, b, n = 24) {
  const res = [];
  for (let i = 0; i <= n; i++) res.push(a + ((b - a) * i) / n);
  return res;
}

function bordZoneMorte(angle, zm, forme) {
  if (forme === "losange") {
    const [dx, dy] = geo.pointPolaire(angle, 1.0);
    const r = zm / Math.max(1e-9, Math.abs(dx) + Math.abs(dy));
    return [dx * r, dy * r];
  }
  return geo.pointPolaire(angle, zm);
}
