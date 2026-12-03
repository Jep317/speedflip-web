// Outils partagés par les exercices : zone diagonale idéale, stick « posé ».

import * as geo from "../geometrie.js";
import { BON, niveauAngle } from "../analyse.js";

export function enZone(conf, x, y) {
  const jeu = conf.jeu;
  return geo.depasseZoneMorteDodge(x, y, jeu.zone_morte_dodge, jeu.forme_zone_morte_dodge)
    && niveauAngle(geo.angleDeg(x, y), conf) === BON;
}

/** Le stick est-il posé dans la zone à l'instant `t` ? [entrée dans la zone, début de l'immobilité] ou null. */
export function debutPose(entrees, t, conf, tolerance, rayon = null) {
  const es = [];
  for (const e of entrees) if (e.t <= t) es.push(e);
  if (!es.length || !enZone(conf, es[es.length - 1].x, es[es.length - 1].y)) return null;
  let i = es.length - 1;
  while (i > 0 && enZone(conf, es[i - 1].x, es[i - 1].y)) i -= 1;
  const tZone = es[i].t;
  let tCalme = tZone;
  if (rayon !== null) {
    const ref = es[es.length - 1];
    for (let j = es.length - 1; j > i; j--) {
      const a = es[j - 1];
      if (Math.hypot(a.x - ref.x, a.y - ref.y) > rayon) {
        tCalme = es[j].t;
        break;
      }
    }
    return [tZone, tCalme];
  }
  let cumul = 0;
  for (let j = es.length - 1; j > i; j--) {
    const a = es[j - 1], b = es[j];
    cumul += Math.hypot(b.x - a.x, b.y - a.y);
    if (cumul > tolerance) {
      tCalme = b.t;
      break;
    }
  }
  return [tZone, tCalme];
}
