// Jauges visuelles : zones de l'anneau d'angle (dessiné par vue_stick) et jauges de temps.
// Les zones vert / orange / rouge reprennent EXACTEMENT les seuils de [speedflip] et [analyse].

import { BON, MAUVAIS, MOYEN, niveauAngle, niveauSeuils } from "./analyse.js";
import { DOUBLE_SAUT } from "./detection.js";
import { FOND, LIGNE, ORANGE, PANNEAU, ROUGE, TEXTE, TEXTE_DOUX, VERT, Rect, draw, melange, texte } from "./theme.js";
import { fx, g } from "./outils.js";
import { tr } from "./langue.js";

export const COULEUR = { [BON]: VERT, [MOYEN]: ORANGE, [MAUVAIS]: ROUGE };
export const EN_ATTENTE = "attente";

export function zonesAngle(conf, borne = 90) {
  const sp = conf.speedflip, an = conf.analyse;
  const aMin = sp.angle_ideal_min, aMax = sp.angle_ideal_max, tol = an.angle_tolerance;
  const ens = new Set([0, borne]);
  for (const c of [aMin - tol, aMin, aMax, aMax + tol]) ens.add(Math.min(borne, Math.max(0, c)));
  const coupes = [...ens].sort((a, b) => a - b);
  const droite = [];
  for (let i = 0; i + 1 < coupes.length; i++) {
    const a = coupes[i], b = coupes[i + 1];
    if (b > a) droite.push([a, b, niveauAngle((a + b) / 2, conf)]);
  }
  const gauche = [...droite].reverse().map(([a, b, n]) => [-b, -a, n]);
  return fusionner([...gauche, ...droite]);
}

export function zonesTemps(ideal, limite, maximum) {
  const coupes = [0, Math.min(ideal, maximum), Math.min(limite, maximum), maximum];
  const niv = [BON, MOYEN, MAUVAIS];
  const res = [];
  for (let i = 0; i < 3; i++) if (coupes[i + 1] > coupes[i]) res.push([coupes[i], coupes[i + 1], niv[i]]);
  return res;
}

function fusionner(zones) {
  const res = [];
  for (const [a, b, n] of zones) {
    const d = res[res.length - 1];
    if (d && d[2] === n && Math.abs(d[1] - a) < 1e-9) res[res.length - 1] = [d[0], b, n];
    else res.push([a, b, n]);
  }
  return res;
}

class Jauge {
  constructor(cle, libelle, ideal, limite, maximum, cleV) {
    Object.assign(this, { cle, libelle, ideal, limite, maximum, cle_v: cleV });
  }

  get zones() {
    return zonesTemps(this.ideal, this.limite, this.maximum);
  }

  niveau(valeur) {
    return niveauSeuils(valeur, this.ideal, this.limite);
  }
}

const DEFS_JAUGES = {
  cancel: ["Cancel", "cancel_ideal_max_ms", "cancel_limite_ms", "cancel_max_ms", "cancel_ms"],
  saut1: ["1er saut", "saut1_ideal_max_ms", "saut1_limite_ms", "saut1_max_ms", "duree_saut1_ms"],
  delai: ["Délai sauts", "delai_sauts_ideal_max_ms", "delai_sauts_limite_ms", "delai_max_ms", "delai_sauts_ms"],
};

function jauges(conf, cles) {
  const an = conf.analyse, jg = conf.jauges;
  const res = [];
  for (const cle of cles) {
    if (!(cle in DEFS_JAUGES)) continue;
    const [lib, kIdeal, kLim, kMax, cleV] = DEFS_JAUGES[cle];
    const limite = an[kLim];
    const maximum = Math.max(Number(jg[kMax]), limite * 1.25);
    res.push(new Jauge(cle, lib, an[kIdeal], limite, maximum, cleV));
  }
  return res;
}

export const jaugesVerticales = (conf) => jauges(conf, conf.jauges.verticales);
export const jaugesPetites = (conf) => jauges(conf, conf.jauges.petites);

export function valeurJauge(j, t, analyse, maintenant) {
  if (t === null || analyse === null) return [null, "—"];
  const v = analyse.v[j.cle_v];
  if (v !== null && v !== undefined) return [v, null];
  const enCours = t.t_fin === null;
  if (j.cle === "cancel") {
    if (t.type === DOUBLE_SAUT || analyse.v.hors_avant) return [null, "—"];
    if (enCours && t.t2 !== null) return [(maintenant - t.t2) * 1000, EN_ATTENTE];
    return [null, "aucun"];
  }
  if (j.cle === "saut1" && enCours) return [(maintenant - t.t1) * 1000, EN_ATTENTE];
  return [null, "—"];
}

function policeQuiTient(polices, chaine, largeur, taille, gras = false, mini = 11) {
  while (taille > mini && polices.get(taille, gras).size(chaine)[0] > largeur) taille -= 1;
  return polices.get(taille, gras);
}

export function fondu(precedentes) {
  const n = precedentes.length;
  return precedentes.map((_, i) => melange(PANNEAU, TEXTE, 0.25 + (0.5 * (i + 1)) / n));
}

export function largeurColonne(conf, largeurDispo) {
  const n = jaugesVerticales(conf).length, petites = jaugesPetites(conf).length;
  if (n === 0 && petites === 0) return 0;
  const larg = Math.max(n, 1) * Math.max(64, Math.min(105, Math.trunc(largeurDispo * 0.075))) + 16;
  return petites ? Math.max(larg, 150) : larg;
}

export function dessinerVerticales(ctx, rect, conf, polices, t, analyse, precedentes, maintenant) {
  draw.rect(ctx, PANNEAU, rect, 0, 12);
  const grandes = jaugesVerticales(conf), petites = jaugesPetites(conf);
  const pPetit = polices.get(Math.max(12, Math.min(14, Math.floor(rect.width / 11))));
  const hPetite = 2 * pPetit.get_linesize() + 10;
  let bas = rect.bottom - 10;
  for (const j of [...petites].reverse()) {
    bas -= hPetite;
    petite(ctx, new Rect(rect.left + 12, bas, rect.width - 24, hPetite), j, pPetit, t, analyse, precedentes, maintenant);
  }
  if (petites.length) {
    bas -= 6;
    draw.line(ctx, LIGNE, [rect.left + 12, bas], [rect.right - 12, bas], 1);
  }
  if (!grandes.length) return;
  const l = Math.floor((rect.width - 16) / grandes.length);
  grandes.forEach((j, i) => {
    const r = new Rect(rect.left + 8 + i * l, rect.top + 10, l, bas - 10 - (rect.top + 10));
    verticale(ctx, r, j, polices, t, analyse, precedentes, maintenant);
  });
}

function petite(ctx, r, j, p, t, analyse, precedentes, maintenant) {
  const [valeur, etat] = valeurJauge(j, t, analyse, maintenant);
  texte(ctx, p, tr(j.libelle), TEXTE_DOUX, [r.left, r.top]);
  let txt, coul;
  if (etat === null) [txt, coul] = [`${fx(valeur)} ms`, COULEUR[j.niveau(valeur)]];
  else [txt, coul] = [etat === EN_ATTENTE ? "…" : "—", TEXTE_DOUX];
  texte(ctx, p, txt, coul, [r.right, r.top], "topright");
  const barre = new Rect(r.left, r.top + p.get_linesize() + 4, r.width, Math.max(6, Math.floor(p.get_linesize() / 2)));
  const X = (ms) => barre.left + (Math.max(0, Math.min(j.maximum, ms)) / j.maximum) * barre.width;
  for (const [a, b, niv] of j.zones) {
    draw.rect(ctx, melange(PANNEAU, COULEUR[niv], 0.4), new Rect(Math.round(X(a)), barre.top, Math.max(1, Math.round(X(b)) - Math.round(X(a))), barre.height));
  }
  const vals = precedentes.filter((q) => q.analyse !== null).map((q) => q.analyse.v[j.cle_v]).filter((v) => v !== null && v !== undefined);
  const couls = fondu(vals);
  vals.forEach((v, i) => draw.line(ctx, couls[i], [X(v), barre.top], [X(v), barre.bottom], 2));
  if (etat === null) {
    const x = X(valeur);
    draw.line(ctx, FOND, [x, barre.top - 4], [x, barre.bottom + 4], 6);
    draw.line(ctx, TEXTE, [x, barre.top - 4], [x, barre.bottom + 4], 3);
  }
}

function verticale(ctx, r, j, polices, t, analyse, precedentes, maintenant) {
  const pLib = policeQuiTient(polices, tr(j.libelle), r.width - 6, Math.max(14, Math.min(22, Math.floor(r.width / 5), Math.floor(r.height / 14))), true);
  texte(ctx, pLib, tr(j.libelle), TEXTE, [r.centerx, r.top], "midtop");
  const pSeuil = polices.get(Math.max(11, Math.floor(r.width / 8)));
  const [valeur, etat] = valeurJauge(j, t, analyse, maintenant);

  let txt, coul;
  if (etat === null) [txt, coul] = [fx(valeur), COULEUR[j.niveau(valeur)]];
  else if (etat === EN_ATTENTE) [txt, coul] = ["…", TEXTE_DOUX];
  else if (etat === "aucun") [txt, coul] = [tr("aucun"), ROUGE];
  else [txt, coul] = ["—", TEXTE_DOUX];
  const pVal = policeQuiTient(polices, tr("aucun"), r.width - 4, Math.max(20, Math.min(Math.floor(r.width / 3), Math.floor(r.height / 8))), true);
  const rUnite = texte(ctx, pSeuil, "ms", TEXTE_DOUX, [r.centerx, r.bottom], "midbottom");
  const rVal = texte(ctx, pVal, txt, coul, [r.centerx, rUnite.top + 4], "midbottom");

  const lPiste = Math.max(16, Math.trunc(r.width * 0.3));
  const sFleche = lPiste * 0.45;
  const haut = r.top + pLib.get_linesize() + Math.trunc(sFleche) + 14;
  const piste = new Rect(0, haut, lPiste, rVal.top - 10 - haut);
  piste.centerx = r.centerx - Math.trunc(r.width * 0.06);
  if (piste.height < 40) return;

  const Y = (ms) => piste.bottom - (Math.max(0, Math.min(j.maximum, ms)) / j.maximum) * piste.height;

  for (const [a, b, niv] of j.zones) {
    const z = new Rect(piste.left, Math.round(Y(b)), piste.width, Math.max(1, Math.round(Y(a)) - Math.round(Y(b))));
    draw.rect(ctx, melange(PANNEAU, COULEUR[niv], 0.4), z);
    draw.line(ctx, PANNEAU, [z.left, z.bottom - 1], [z.right - 1, z.bottom - 1], 2);
  }
  for (const s of [j.ideal, j.limite]) {
    if (s < j.maximum) {
      draw.line(ctx, TEXTE_DOUX, [piste.right + 1, Y(s)], [piste.right + 5, Y(s)], 1);
      texte(ctx, pSeuil, g(s), TEXTE_DOUX, [piste.right + 7, Y(s)], "midleft");
    }
  }

  if (valeur !== null) {
    const plein = etat === null ? COULEUR[j.niveau(valeur)] : melange(PANNEAU, TEXTE, 0.45);
    const y = Y(valeur);
    draw.rect(ctx, plein, new Rect(piste.left, y, piste.width, piste.bottom - y));
  } else if (etat === "aucun") {
    draw.rect(ctx, ROUGE, piste);
  }
  draw.rect(ctx, LIGNE, piste.inflate(4, 4), 2, 4);

  const vals = precedentes.filter((q) => q.analyse !== null).map((q) => q.analyse.v[j.cle_v]).filter((v) => v !== null && v !== undefined);
  const couls = fondu(vals);
  vals.forEach((v, i) => draw.line(ctx, couls[i], [piste.left - 12, Y(v)], [piste.left - 3, Y(v)], 3));

  if (valeur !== null) {
    const y = Y(valeur);
    draw.line(ctx, FOND, [piste.left - 7, y], [piste.right + 6, y], 8);
    draw.line(ctx, etat === null ? TEXTE : TEXTE_DOUX, [piste.left - 6, y], [piste.right + 5, y], 4);
  }
  if ((valeur !== null && valeur > j.maximum) || etat === "aucun") {
    const cx = piste.centerx, s = sFleche;
    draw.polygon(ctx, ROUGE, [[cx, piste.top - 6 - s], [cx - s, piste.top - 6], [cx + s, piste.top - 6]]);
  }
}
