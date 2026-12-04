// Chronologie d'une tentative : barres Saut / Boost / Accél / Air roll + courbes X/Y.
// Axe du temps en ms, 0 = 1er saut. Repères : 2e saut, cancel, fenêtre de cancel idéal.

import * as mesures from "./mesures.js";
import { BON, MOYEN, niveauAvance } from "./analyse.js";
import { BLEU, JAUNE, LIGNE, ORANGE, PANNEAU, ROUGE, TEXTE, TEXTE_DOUX, VERT, Rect, avecAlpha, draw, texte } from "./theme.js";
import { sx } from "./outils.js";
import { tr } from "./langue.js";

const COUL_X = [190, 130, 255];
const COUL_Y = [80, 215, 230];

export function dessiner(ctx, rect, conf, polices, t, maintenant, curseur = null) {
  draw.rect(ctx, PANNEAU, rect, 0, 12);
  const p = polices.get(Math.max(12, Math.floor(rect.height / 18)));
  const pTitre = polices.get(Math.max(13, Math.floor(rect.height / 16)), true);
  texte(ctx, pTitre, tr("Chronologie"), TEXTE, [rect.left + 16, rect.top + 8]);
  if (t === null) {
    texte(ctx, p, tr("La chronologie de la prochaine tentative s'affichera ici."), TEXTE_DOUX, [rect.left + 16, rect.top + 8 + pTitre.get_linesize()]);
    return;
  }

  const tDeb = t.t1 - 0.25;
  const tFin = t.t_fin !== null ? t.t_fin : Math.max(maintenant, t.t1 + 0.3);
  const zone = new Rect(rect.left + 86, rect.top + 14 + pTitre.get_linesize(), rect.width - 86 - 18,
    rect.height - 30 - pTitre.get_linesize() - p.get_linesize());
  if (zone.width < 50 || zone.height < 60) return;

  const X = (instant) => zone.left + ((instant - tDeb) / (tFin - tDeb)) * zone.width;
  const sp = conf.speedflip, an = conf.analyse;

  if (t.t2 !== null) {
    const x0 = X(t.t2);
    const x1 = Math.min(zone.right, X(t.t2 + an.cancel_ideal_max_ms / 1000));
    draw.rect(ctx, [80, 200, 120, 40], new Rect(x0, zone.top, Math.max(1, Math.trunc(x1 - x0)), zone.height));
  }

  const pre = t.type === "flip" ? mesures.preOrientation(t, conf) : null;

  const dureeMs = (tFin - tDeb) * 1000;
  const pasMs = (dureeMs / 100) * 46 < zone.width ? 100 : 200;
  for (let ms = -200; ms <= dureeMs; ms += pasMs) {
    const x = X(t.t1 + ms / 1000);
    if (x >= zone.left) {
      draw.line(ctx, LIGNE, [x, zone.top], [x, zone.bottom], 1);
      texte(ctx, p, `${ms}`, TEXTE_DOUX, [x, zone.bottom + 2], "midtop");
    }
  }

  const pistes = [["Saut", (e) => e.saut, TEXTE], ["Boost", (e) => e.boost, ORANGE],
    ["Accél", (e) => e.accel, VERT], ["Air roll", (e) => e.air_roll, BLEU]];
  const hPiste = Math.max(10, Math.trunc(zone.height * 0.11));
  let y = zone.top;
  for (const [nom, pred, coul] of pistes) {
    texte(ctx, p, tr(nom), TEXTE_DOUX, [rect.left + 16, y + Math.floor(hPiste / 2)], "midleft");
    barres(ctx, t, pred, coul, X, y + 2, hPiste - 4, tDeb, tFin);
    y += hPiste;
  }

  const courbes = new Rect(zone.left, y + 6, zone.width, zone.bottom - y - 6);
  const milieu = courbes.centery;
  const Y = (v) => milieu - (v * courbes.height) / 2;

  if (pre !== null) {
    const x0 = Math.max(courbes.left, X(pre.debut)), x1 = Math.min(courbes.right, X(pre.fin));
    const coulPre = pre.bas ? ORANGE : BLEU;
    if (x1 > x0) {
      draw.rect(ctx, avecAlpha(coulPre, 45), new Rect(x0, courbes.top, Math.trunc(x1 - x0) + 1, courbes.height));
      texte(ctx, p, tr("pré-orient.") + (pre.bas ? " (" + tr("bas") + ")" : ""), coulPre, [x0 + 2, courbes.top + p.get_linesize()], "topleft");
    }
  }
  draw.line(ctx, LIGNE, [courbes.left, milieu], [courbes.right, milieu], 1);
  const ys = Y(-sp.seuil_cancel_y);
  for (let xx = courbes.left; xx < courbes.right; xx += 10) draw.line(ctx, [90, 140, 255], [xx, ys], [xx + 5, ys], 1);
  texte(ctx, p, "stick X", COUL_X, [rect.left + 16, courbes.top + courbes.height * 0.3], "midleft");
  texte(ctx, p, "stick Y", COUL_Y, [rect.left + 16, courbes.top + courbes.height * 0.7], "midleft");
  for (const [attr, coul] of [["x", COUL_X], ["y", COUL_Y]]) {
    let pts = [];
    for (const e of t.entrees) {
      if (e.t < tDeb) {
        pts = [[X(tDeb), Y(e[attr])]];
        continue;
      }
      if (pts.length) pts.push([X(e.t), pts[pts.length - 1][1]]);
      pts.push([X(e.t), Y(e[attr])]);
    }
    if (pts.length) {
      pts.push([X(tFin), pts[pts.length - 1][1]]);
      ctx.save();
      draw.lines(ctx, coul, false, pts, 2);
      ctx.restore();
    }
  }

  const repere = (instant, coul, lib, ancre) => {
    const x = X(instant);
    draw.line(ctx, coul, [x, zone.top], [x, zone.bottom], 2);
    texte(ctx, p, tr(lib), coul, [ancre === "bottomright" ? x - 3 : x + 3, zone.top - 2], ancre);
  };

  if (curseur !== null && tDeb <= curseur && curseur <= tFin) {
    const x = X(curseur);
    draw.line(ctx, JAUNE, [x, zone.top], [x, zone.bottom], 3);
    texte(ctx, p, `${sx((curseur - t.t1) * 1000)} ms`, JAUNE, [x + 4, zone.bottom - 2 - p.get_linesize()], "bottomleft");
  }
  repere(t.t1, TEXTE, "1er saut", "bottomright");
  if (t.t2 !== null) {
    repere(t.t2, JAUNE, "2e saut", "bottomleft");
    const pc = Math.abs(t.angle2) <= an.cote_min ? mesures.pointCancel(t, sp.seuil_cancel_y) : null;
    const d = t.type === "flip" ? mesures.debutDescente(t, conf) : null;
    if (d !== null) {
      const niv = niveauAvance((d - t.t2) * 1000, conf);
      const coul = niv === BON ? VERT : niv === MOYEN ? ORANGE : ROUGE;
      const x = X(d);
      for (let yy = Math.trunc(courbes.top); yy < Math.trunc(zone.bottom); yy += 8) {
        draw.line(ctx, coul, [x, yy], [x, Math.min(zone.bottom, yy + 4)], 2);
      }
      texte(ctx, p, tr("baisse"), coul, [x - 3, courbes.top + 1], "topright");
    }
    if (pc !== null) {
      const x = X(pc.t);
      draw.line(ctx, ROUGE, [x, zone.top + 4 * hPiste], [x, zone.bottom], 2);
      texte(ctx, p, tr("cancel"), ROUGE, [x + 3, zone.bottom - 2], "bottomleft");
    }
  }
}

function barres(ctx, t, pred, coul, X, y, h, tDeb, tFin) {
  const morceaux = [];
  const es = t.entrees;
  for (let i = 0; i < es.length; i++) {
    const a = Math.max(es[i].t, tDeb);
    const b = Math.min(i + 1 < es.length ? es[i + 1].t : tFin, tFin);
    if (b > a && pred(es[i])) {
      const der = morceaux[morceaux.length - 1];
      if (der && Math.abs(der[1] - a) < 1e-9) der[1] = b;
      else morceaux.push([a, b]);
    }
  }
  for (const [a, b] of morceaux) draw.rect(ctx, coul, new Rect(X(a), y, Math.max(2, X(b) - X(a)), h), 0, 3);
}
