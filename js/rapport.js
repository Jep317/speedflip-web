// Rapport de fin de match : bilan des kickoffs (touche F).
//
// Sans données du jeu, la fin du match est donnée par l'utilisateur ([F]). Le match
// commence à l'ouverture, au passage en mode match [M], ou après le rapport précédent.

import { FORMULE_SCORE } from "./analyse.js";
import { FLIP, SAUT_SIMPLE } from "./detection.js";
import { isoLocal } from "./outils.js";
import { tr } from "./langue.js";

export const ORDRE_RESULTATS = ["Speedflip", "Speedflip partiel", "Flip diagonal", "Double saut", "Sans 2e saut", "Autre flip"];
export const NB_COMPARAISON = 5;

export function resultatDe(t) {
  if (t.type === SAUT_SIMPLE || t.analyse === null) return "Sans 2e saut";
  const r = t.analyse.resultat;
  return ORDRE_RESULTATS.includes(r) ? r : "Autre flip";
}

/** « Cancel trop tardif (112 ms) : tire… » -> « Cancel trop tardif ». */
export function categorie(verdict) {
  return verdict.split(/ \(| ?: /)[0].trim();     // « Late cancel (112 ms): … » aussi
}

export function conseil(verdict) {
  const m = / ?: /.exec(verdict);
  return m ? verdict.slice(m.index + m[0].length) : verdict;
}

function moyenne(vals) {
  const v = vals.filter((x) => x !== null && x !== undefined);
  return v.length ? Math.round((v.reduce((s, x) => s + x, 0) / v.length) * 10) / 10 : null;
}

function compter(liste) {
  const c = new Map();
  for (const x of liste) c.set(x, (c.get(x) ?? 0) + 1);
  return c;
}

export function construire(kickoffs, conf, dateDe, precedents = []) {
  const seuil = conf.session.seuil_reussite;
  const analyses = kickoffs.filter((t) => t.analyse !== null);
  const flips = analyses.filter((t) => t.type === FLIP);
  const resultats = compter(kickoffs.map(resultatDe));
  const defauts = compter(analyses.filter((t) => !t.analyse.verdict.startsWith("Excellent")).map((t) => categorie(t.analyse.verdict)));
  const sans2e = kickoffs.filter((t) => t.type === SAUT_SIMPLE).length;
  if (sans2e) defauts.set("Pas de 2e saut", (defauts.get("Pas de 2e saut") ?? 0) + sans2e);

  let defaut = null;
  if (defauts.size) {
    let cat = null, n = 0;
    for (const [k, v] of defauts) if (v > n) { cat = k; n = v; }      // most_common : 1er à égalité
    const ex = [...analyses].reverse().find((t) => categorie(t.analyse.verdict) === cat);
    const exemple = ex ? ex.analyse.verdict : tr("Enchaîne le 2e saut juste après le 1er, stick en diagonale");
    defaut = { texte: cat, n, conseil: conseil(exemple) };
  }

  const fiche = (t) => {
    const a = t.analyse;
    return {
      numero: t.numero, date: dateDe(t), resultat: resultatDe(t),
      cote: t.type !== FLIP ? null : t.angle2 < 0 ? "gauche" : "droite",
      score: a === null ? null : a.score,
      angle: t.type !== FLIP ? null : Math.round(t.angle2 * 10) / 10,
      cancel_ms: a === null ? null : a.v.cancel_ms ?? null,
      avance_ms: a === null ? null : a.v.avance_cancel_ms ?? null,
      verdict: a === null ? tr("Pas de 2e saut (saut simple)") : a.verdict,
    };
  };

  const fiches = kickoffs.map(fiche);
  const scores = analyses.map((t) => t.analyse.score);
  const notes = fiches.filter((f) => f.score !== null);
  const rapport = {
    type: "rapport_match",
    formule_score: FORMULE_SCORE,
    debut: fiches.length ? fiches[0].date : null,
    fin: fiches.length ? fiches[fiches.length - 1].date : null,
    cree: isoLocal(new Date()),
    n: kickoffs.length,
    resultats: Object.fromEntries(ORDRE_RESULTATS.filter((r) => resultats.get(r)).map((r) => [r, resultats.get(r)])),
    taux_speedflip: kickoffs.length ? Math.round((100 * (resultats.get("Speedflip") ?? 0)) / kickoffs.length * 10) / 10 : 0,
    reussites: scores.filter((s) => s >= seuil).length,
    moyennes: {
      score: moyenne(scores),
      angle: moyenne(flips.map((t) => Math.abs(t.angle2))),
      cancel: moyenne(flips.map((t) => t.analyse.v.cancel_ms)),
      avance: moyenne(flips.map((t) => t.analyse.v.avance_cancel_ms)),
      delai: moyenne(analyses.map((t) => t.analyse.v.delai_sauts_ms)),
    },
    cotes: { gauche: fiches.filter((f) => f.cote === "gauche").length, droite: fiches.filter((f) => f.cote === "droite").length },
    defaut,
    meilleur: notes.reduce((m, f) => (m === null || f.score > m.score ? f : m), null),
    pire: notes.reduce((m, f) => (m === null || f.score < m.score ? f : m), null),
    kickoffs: fiches,
  };
  rapport.comparaison = comparer(rapport, precedents);
  return rapport;
}

export function comparer(rapport, precedents) {
  const prec = precedents.filter((r) => r.n).slice(-NB_COMPARAISON);
  if (!prec.length) return null;
  return {
    matchs: prec.length,
    score: moyenne(prec.map((r) => r.moyennes?.score)),
    taux_speedflip: moyenne(prec.map((r) => r.taux_speedflip)),
    cancel: moyenne(prec.map((r) => r.moyennes?.cancel)),
  };
}
