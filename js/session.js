// Statistiques de la série en cours (calculs purs).
//
// Une tentative « compte » si elle a été analysée (flip ou double saut) et,
// en mode match, si elle ressemble à un speedflip.
// Réussite = score >= [session] seuil_reussite.

import { FLIP } from "./detection.js";

export function stat(valeurs) {
  const vals = [...valeurs].filter((v) => v !== null && v !== undefined);
  if (!vals.length) return null;
  const m = vals.reduce((s, v) => s + v, 0) / vals.length;
  const et = Math.sqrt(vals.reduce((s, v) => s + (v - m) ** 2, 0) / vals.length);
  return { n: vals.length, moyenne: m, ecart_type: et };
}

export function retenues(tentatives, modeMatch) {
  return tentatives.filter((t) => t.analyse !== null && (t.candidat || !modeMatch));
}

export class Bilan {
  constructor() {
    this.n = 0;
    this.reussites = 0;
    this.taux = 0;
    this.serie_actuelle = 0;
    this.meilleure_serie = 0;
    this.score_10 = null;
    this.angle_10 = null;
    this.cancel_10 = null;
    this.avance_10 = null;
    this.stable_10 = null;
    this.meilleure = null;
    this.par_cote = {};
    this.pre_orientation = {};
  }
}

function cote(t) {
  if (t.type !== FLIP) return null;
  return t.angle2 < 0 ? "gauche" : "droite";
}

export function bilan(tentatives, conf) {
  const seuil = conf.session.seuil_reussite;
  const b = new Bilan();
  if (!tentatives.length) return b;
  const scores = tentatives.map((t) => t.analyse.score);
  b.n = tentatives.length;
  b.reussites = scores.filter((s) => s >= seuil).length;
  b.taux = (100 * b.reussites) / b.n;
  let serie = 0;
  for (const s of scores) {
    serie = s >= seuil ? serie + 1 : 0;
    b.meilleure_serie = Math.max(b.meilleure_serie, serie);
  }
  b.serie_actuelle = serie;

  const dix = tentatives.slice(-10);
  b.score_10 = stat(dix.map((t) => t.analyse.score));
  b.angle_10 = stat(dix.filter((t) => t.type === FLIP).map((t) => Math.abs(t.angle2)));
  b.cancel_10 = stat(dix.filter((t) => t.type === FLIP).map((t) => t.analyse.v.cancel_ms));
  b.avance_10 = stat(dix.filter((t) => t.type === FLIP).map((t) => t.analyse.v.avance_cancel_ms));
  const flips10 = dix.filter((t) => t.type === FLIP);
  b.stable_10 = flips10.length ? (100 * flips10.filter((t) => t.analyse.v.stick_stable).length) / flips10.length : null;
  b.meilleure = tentatives.reduce((m, t) => (m === null || t.analyse.score > m.analyse.score ? t : m), null);

  for (const c of ["gauche", "droite"]) {
    const ts = tentatives.filter((t) => cote(t) === c);
    b.par_cote[c] = {
      n: ts.length,
      taux: ts.length ? (100 * ts.filter((t) => t.analyse.score >= seuil).length) / ts.length : null,
      score: stat(ts.map((t) => t.analyse.score)),
      angle: stat(ts.map((t) => Math.abs(t.angle2))),
      cancel: stat(ts.map((t) => t.analyse.v.cancel_ms)),
      avance: stat(ts.map((t) => t.analyse.v.avance_cancel_ms)),
      stable: ts.length ? (100 * ts.filter((t) => t.analyse.v.stick_stable).length) / ts.length : null,
    };
  }

  const flips = tentatives.filter((t) => t.type === FLIP);
  const groupes = {
    sans: flips.filter((t) => !t.analyse.v.pre_orientation),
    avec: flips.filter((t) => t.analyse.v.pre_orientation),
  };
  groupes.horizontale = groupes.avec.filter((t) => !t.analyse.v.pre_bas);
  groupes.bas = groupes.avec.filter((t) => t.analyse.v.pre_bas);
  for (const [cle, ts] of Object.entries(groupes)) b.pre_orientation[cle] = resumeGroupe(ts);
  return b;
}

export function resumeGroupe(ts) {
  return {
    n: ts.length,
    score: stat(ts.map((t) => t.analyse.score)),
    angle: stat(ts.map((t) => Math.abs(t.angle2))),
    cancel: stat(ts.map((t) => t.analyse.v.cancel_ms)),
  };
}
