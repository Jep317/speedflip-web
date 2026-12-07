// Analyse d'une tentative : mesures, niveaux (vert/orange/rouge), score, verdict.
//
// Toutes les mesures viennent des entrées manette (aucune donnée du jeu).
// Les temps sont en ms, relatifs au 1er saut sauf mention contraire.

import * as geo from "./geometrie.js";
import { DOUBLE_SAUT, FLIP } from "./detection.js";
import { avanceCancelMs, entreeA, pointCancel, preOrientation, vitesseStick } from "./mesures.js";
import { fx, g, sx } from "./outils.js";
import { tr, trf } from "./langue.js";

export const BON = "bon", MOYEN = "moyen", MAUVAIS = "mauvais", INFO = "info";

export class Mesure {
  constructor(cle, libelle, valeur, niveau = INFO) {
    Object.assign(this, { cle, libelle, valeur, niveau });
  }
}

export class Analyse {
  constructor({ score, verdict, niveau_verdict, mesures = [], v = {}, resultat = "", niveau_resultat = INFO,
    avertissements = [], detail = [] }) {
    Object.assign(this, { score, verdict, niveau_verdict, mesures, v, resultat, niveau_resultat, avertissements, detail });
  }

  mesure(cle) {
    return this.mesures.find((m) => m.cle === cle) ?? null;
  }
}

class Critere {
  /** court : la correction en quelques mots, sous la jauge du panneau. */
  constructor(cle, libelle, sous, niveau, conseil = "", court = "") {
    Object.assign(this, { cle, libelle, sous, niveau, conseil, court });
  }
}

class Perte {
  /** sous : réussite du critère (0..1, null pour un avertissement) ; court : correction en quelques mots. */
  constructor(cle, libelle, points, niveau, conseil = "", sous = null, court = "") {
    Object.assign(this, { cle, libelle, points, niveau, conseil, sous, court });
  }
}

// 4 (07/12/2026) : part_vitesse = 0, le mouvement du stick au 2e appui ne coûte plus de points.
export const FORMULE_SCORE = 4;
export const CRITERES = ["angle", "cancel", "delai", "avance", "boost", "air_roll"];

/** Courbe par morceaux [[x, %], ...], plate aux extrémités. Renvoie 0..1. */
export function courbe(points, x) {
  const pts = points.map(([a, b]) => [Number(a), Number(b)]).sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  if (x <= pts[0][0]) return pts[0][1] / 100;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    if (x <= x1) return (y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1e-9)) / 100;
  }
  return pts[pts.length - 1][1] / 100;
}

const ORDRE = [INFO, BON, MOYEN, MAUVAIS];
export function pire(...niveaux) {
  let m = niveaux[0];
  for (const n of niveaux) if (ORDRE.indexOf(n) > ORDRE.indexOf(m)) m = n;
  return m;
}

/** Moyenne pondérée des sous-scores, puis « maillon faible » (voir l'appli Windows). */
export function calculerScore(criteres, avertissements, sc) {
  const cles = Object.keys(criteres);
  const poids = {};
  for (const c of cles) poids[c] = Number(sc["poids_" + c]);
  const total = cles.reduce((s, c) => s + poids[c], 0) || 1.0;
  const moyenne = (cles.reduce((s, c) => s + poids[c] * criteres[c].sous, 0) / total) * 100;
  const pertes = {};
  for (const c of cles) pertes[c] = ((poids[c] * (1 - criteres[c].sous)) / total) * 100;
  let ref = -Infinity;
  for (const [cle, v] of Object.entries(sc)) if (cle.startsWith("poids_")) ref = Math.max(ref, Number(v));
  ref = ref || 1.0;
  const facteurs = [];
  for (const c of cles) {
    const k = criteres[c];
    const f = k.niveau === MOYEN ? sc.facteur_orange : k.niveau === MAUVAIS ? sc.facteur_rouge : null;
    if (f !== null) facteurs.push([c, (sc.maillon_selon_poids ?? true) ? f ** (poids[c] / ref) : f]);
  }
  avertissements.forEach((_, i) => facteurs.push([`avert${i}`, sc.facteur_avertissement]));
  const produit = facteurs.reduce((p, [, f]) => p * f, 1);
  const score = moyenne * produit;
  const logs = facteurs.map(([c, f]) => [c, -Math.log(Math.max(f, 1e-9))]);
  const sommeLogs = logs.reduce((s, [, l]) => s + l, 0);
  for (const [c, l] of logs) {
    if (sommeLogs > 0) pertes[c] = (pertes[c] ?? 0) + ((moyenne - score) * l) / sommeLogs;
  }
  const detail = cles.map((c) => new Perte(c, criteres[c].libelle, pertes[c], criteres[c].niveau, criteres[c].conseil,
    criteres[c].sous, criteres[c].court || criteres[c].conseil));
  avertissements.forEach((a, i) => detail.push(new Perte(`avert${i}`, tr("Avertissement"), pertes[`avert${i}`] ?? 0, MOYEN, a, null, a)));
  // tri stable, comme sorted() de Python
  detail.sort((a, b) => b.points - a.points);
  return [score, detail];
}

// ----------------------------------------------------------------------------
// Outils sur les entrées (état constant par morceaux entre deux entrées)
export function dureeVraie(t, predicat, debut, fin) {
  let total = 0;
  const es = t.entrees;
  for (let i = 0; i < es.length; i++) {
    const a = Math.max(es[i].t, debut);
    const b = Math.min(i + 1 < es.length ? es[i + 1].t : fin, fin);
    if (b > a && predicat(es[i])) total += b - a;
  }
  return total;
}

export function premierInstant(t, predicat, depuis) {
  const e0 = entreeA(t, depuis);
  if (e0 !== null && predicat(e0)) return depuis;
  for (const e of t.entrees) if (e.t > depuis && predicat(e)) return e.t;
  return null;
}

export function niveauSeuils(valeur, idealMax, limite) {
  return valeur <= idealMax ? BON : valeur <= limite ? MOYEN : MAUVAIS;
}

export function niveauAngle(angle, conf) {
  const sp = conf.speedflip;
  const a = Math.abs(angle);
  const ecart = Math.max(0, sp.angle_ideal_min - a, a - sp.angle_ideal_max);
  return ecart === 0 ? BON : ecart <= conf.analyse.angle_tolerance ? MOYEN : MAUVAIS;
}

export function niveauAvance(avanceMs, conf) {
  const an = conf.analyse;
  if (avanceMs >= an.avance_bon_min_ms) return BON;
  return avanceMs >= an.avance_limite_ms ? MOYEN : MAUVAIS;
}

export const MESSAGE_PRE_BAS = "Pré-orientation trop vers le bas : la voiture lève le nez. Essaie plus à l'horizontale.";

export function messagePreBas() {
  return tr(MESSAGE_PRE_BAS);
}

export function messageEncoreBas(y2) {
  return trf("Stick encore bas au 2e saut (Y {y}) : après la pré-orientation, remonte en diagonale avant d'appuyer", { y: sx(y2, 2) });
}

export function messageAnticipation(avanceMs) {
  return trf("Tu baisses le stick avant d'appuyer ({ms} ms trop tôt) : attends d'être en diagonale pour sauter", { ms: fx(-avanceMs) });
}

/** Stick en diagonale avant, puis tiré vers le bas AVANT le 2e appui. */
export function stickTireTropTot(t, conf) {
  if (t.t2 === null || t.y2 >= 0) return null;
  const zm = conf.jeu.zone_morte_dodge, forme = conf.jeu.forme_zone_morte_dodge;
  const limite = conf.analyse.cote_min;
  let dernier = null;
  for (const e of t.entrees) {
    if (e.t >= t.t2) break;
    if (e.t >= t.t1 && e.y > 0 && Math.abs(geo.angleDeg(e.x, e.y)) <= limite && geo.depasseZoneMorteDodge(e.x, e.y, zm, forme)) {
      dernier = e;
    }
  }
  if (dernier === null) return null;
  const suivanteE = t.entrees.find((e) => e.t > dernier.t);
  const suivante = suivanteE ? suivanteE.t : t.t2;
  const ms = (t.t2 - suivante) * 1000;
  return ms <= conf.analyse.stick_trop_tot_max_ms ? ms : null;
}

export function typeDeFlip(t, conf) {
  if (t.type === DOUBLE_SAUT) return "double saut";
  const a = Math.abs(t.angle2);
  const an = conf.analyse;
  if (a < an.avant_max) return "avant";
  if (a <= an.cote_min) return "diagonale";
  if (a <= an.arriere_min) return "côté";
  return "arrière";
}

// ----------------------------------------------------------------------------
export function analyser(t, conf) {
  const sp = conf.speedflip, an = conf.analyse, sc = conf.score;
  const fin = t.t_fin !== null ? t.t_fin : t.entrees.length ? t.entrees[t.entrees.length - 1].t : t.t1;
  const v = { type: t.type, angle: t.angle2, amplitude: t.amplitude2 };
  const m = [];
  let crit = {};

  const ms = (instant) => (instant === null ? null : (instant - t.t1) * 1000);

  // --- Départ au GO (compte à rebours) : affiché, pas noté ----
  const dep = t.depart;
  if (dep) {
    const en = conf.entrainement;
    v.reaction_ms = dep.reaction_ms ?? null;
    v.go_saut1_ms = dep.go_saut1_ms ?? null;
    const saut1 = trf("1er saut +{ms} ms", { ms: fx(dep.go_saut1_ms) });
    const libDep = tr("Départ (GO)");
    if (dep.faux_depart) m.push(new Mesure("depart", libDep, tr("faux départ (saut avant le GO)"), MAUVAIS));
    else if (dep.anticipe) m.push(new Mesure("depart", libDep, `${tr("anticipé (tenu au GO)")} · ${saut1}`));
    else if (dep.reaction_ms === null || dep.reaction_ms === undefined) m.push(new Mesure("depart", libDep, `${tr("réaction non mesurée")} · ${saut1}`));
    else {
      const r = dep.reaction_ms;
      m.push(new Mesure("depart", libDep, `${trf("réaction {ms} ms", { ms: fx(r) })} · ${saut1}`, niveauSeuils(r, en.reaction_bon_ms, en.reaction_limite_ms)));
    }
  }

  // --- Flip : angle et type ---
  const aMin = sp.angle_ideal_min, aMax = sp.angle_ideal_max;
  const genre = typeDeFlip(t, conf);
  let tropLarge = false;
  v.genre = genre;
  const a = Math.abs(t.angle2);
  const ecartAngle = Math.max(0, aMin - a, a - aMax);
  v.ecart_angle = ecartAngle;
  if (t.type === FLIP) {
    const niv = niveauAngle(t.angle2, conf);
    m.push(new Mesure("angle", tr("Angle du flip"), `${sx(t.angle2)}°`, niv));
    m.push(new Mesure("genre", tr("Type de flip"), tr(genre), niv));
    let conseil = "", court = "";
    const zone = { a: sx(t.angle2), min: g(aMin), max: g(aMax) };
    if (a < aMin) {
      conseil = trf("Flip trop droit ({a}°) : vise 11 h ou 1 h ({min}–{max}°)", zone);
      court = trf("Trop droit : vise 11 h ou 1 h ({min}–{max}°)", zone);
    } else if (a > aMax) {
      tropLarge = true;
      conseil = trf("Flip trop sur le côté ({a}°) : vise 11 h ou 1 h ({min}–{max}°)", zone);
      court = trf("Trop sur le côté : vise 11 h ou 1 h ({min}–{max}°)", zone);
    }
    crit.angle = new Critere("angle", tr("Angle du flip"), courbe(sc.courbe_angle, ecartAngle), niv, conseil, court);
  } else {
    m.push(new Mesure("genre", tr("Type"), tr("double saut"), MAUVAIS));
    m.push(new Mesure("angle", tr("Stick au 2e saut"), trf("{a}° · amplitude {amp}", { a: sx(t.angle2), amp: fx(t.amplitude2, 2) }), MAUVAIS));
  }

  // --- Pré-orientation ---
  const pre = t.type === FLIP ? preOrientation(t, conf) : null;
  const po = conf.pre_orientation;
  const avertissements = [];
  v.pre_orientation = pre !== null;
  Object.assign(v, { pre_angle: null, pre_amplitude: null, pre_duree_ms: null, pre_y_min: null, pre_bas: null });
  if (t.type === FLIP) {
    if (pre === null) m.push(new Mesure("pre", tr("Pré-orientation"), tr("aucune")));
    else {
      Object.assign(v, { pre_angle: pre.angle, pre_amplitude: pre.amplitude, pre_duree_ms: pre.duree_ms, pre_y_min: pre.y_min, pre_bas: pre.bas });
      m.push(new Mesure("pre", tr("Pré-orientation"),
        `${tr(pre.cote)} ${geo.angleVersHorloge(pre.angle)} · ${fx(pre.amplitude, 2)} · ${fx(pre.duree_ms)} ms` + (pre.bas ? " · " + tr("bas") : ""),
        pre.bas ? MOYEN : INFO));
      if (pre.bas) avertissements.push(messagePreBas());
    }
  }
  const encoreBas = pre !== null && t.y2 < po.y_diagonale_min;
  v.encore_bas = encoreBas;

  const horsAvant = t.type === FLIP && a > an.cote_min;
  const tropTot = horsAvant ? stickTireTropTot(t, conf) : null;
  v.hors_avant = horsAvant;
  v.stick_trop_tot_ms = tropTot;
  if (tropTot !== null) m.push(new Mesure("trop_tot", tr("Stick avant le 2e saut"), trf("tiré vers le bas {ms} ms trop tôt", { ms: fx(tropTot) }), MAUVAIS));

  // --- Sauts ---
  const d1 = ms(t.t1_relache);
  v.duree_saut1_ms = d1;
  if (d1 !== null) m.push(new Mesure("saut1", tr("Appui 1er saut"), `${fx(d1)} ms`, niveauSeuils(d1, an.saut1_ideal_max_ms, an.saut1_limite_ms)));
  const delai = ms(t.t2);
  v.delai_sauts_ms = delai;
  v.relache_vers_2e_ms = t.t2 === null || t.t1_relache === null ? null : (t.t2 - t.t1_relache) * 1000;
  if (delai !== null) {
    const lim = an.delai_sauts_limite_ms, ideal = an.delai_sauts_ideal_max_ms;
    m.push(new Mesure("delai", tr("Appui → 2e appui"), `${fx(delai)} ms`, niveauSeuils(delai, ideal, lim)));
    if (v.relache_vers_2e_ms !== null) m.push(new Mesure("relache", tr("Relâche → 2e appui"), `${fx(v.relache_vers_2e_ms)} ms`));
    crit.delai = new Critere("delai", tr("Délai entre les sauts"), courbe(sc.courbe_delai, delai), niveauSeuils(delai, ideal, lim),
      trf("2e saut trop lent ({ms} ms après le 1er) : enchaîne les deux sauts plus vite", { ms: fx(delai) }),
      trf("Trop lent : enchaîne les deux sauts (moins de {ms} ms)", { ms: g(ideal) }));
  }

  // --- Cancel ---
  const pc = t.type === FLIP && !horsAvant ? pointCancel(t, sp.seuil_cancel_y) : null;
  v.cancel_ms = null;
  if (horsAvant) {
    m.push(new Mesure("cancel", tr("Cancel"), tr("sans objet (flip pas vers l'avant)"), MAUVAIS));
    crit.cancel = new Critere("cancel", tr("Cancel"), 0, MAUVAIS, tr("Flip pas vers l'avant : pas de cancel possible"),
      tr("Impossible : le flip ne part pas vers l'avant"));
  } else if (t.type === FLIP) {
    if (pc === null) {
      m.push(new Mesure("cancel", tr("Cancel"), tr("aucun (stick jamais tiré vers le bas)"), MAUVAIS));
      crit.cancel = new Critere("cancel", tr("Cancel"), 0, MAUVAIS, tr("Pas de cancel : tire le stick vers le bas dès le 2e saut"),
        tr("Absent : tire le stick vers le bas dès le 2e saut"));
    } else {
      const cMs = (pc.t - t.t2) * 1000;
      v.cancel_ms = cMs;
      const lim = an.cancel_limite_ms, ideal = an.cancel_ideal_max_ms;
      const nivTemps = niveauSeuils(cMs, ideal, lim);
      m.push(new Mesure("cancel", tr("Temps de cancel"), `${fx(cMs)} ms`, nivTemps));

      const seuil = sp.seuil_cancel_y;
      const finMaintien = premierInstant(t, (e) => e.y >= -seuil, pc.t) || fin;
      v.cancel_maintien_ms = (finMaintien - pc.t) * 1000;
      let pendant = t.entrees.filter((e) => pc.t <= e.t && e.t <= finMaintien && e.y < -seuil);
      if (!pendant.length) pendant = [pc];
      let bas = pendant[0];
      for (const e of pendant) if (e.y < bas.y) bas = e;
      const angC = geo.angleDeg(bas.x, bas.y);
      v.cancel_angle = angC;
      v.cancel_profondeur = -bas.y;
      let cote;
      if (Math.abs(angC) >= 180 - an.plein_bas_tolerance) cote = "plein_bas";
      else if ((bas.x < 0) === (t.x2 < 0)) cote = "meme_cote";
      else cote = "inverse";
      v.cancel_cote = cote;
      const libelles = { plein_bas: tr("plein bas"), meme_cote: tr("même côté que le flip"), inverse: tr("côté inverse") };
      const indifferent = an.cancel_cote_ideal === "indifferent";
      const coteOk = indifferent || cote === "plein_bas" || cote === an.cancel_cote_ideal;
      const profOk = -bas.y >= an.cancel_profondeur_min;
      m.push(new Mesure("cancel_dir", tr("Direction du cancel"), `${sx(angC)}° (${geo.angleVersHorloge(angC)}) · Y ${sx(bas.y, 2)}`, profOk ? BON : MOYEN));
      m.push(new Mesure("cancel_cote", tr("Côté du cancel"), libelles[cote], indifferent ? INFO : coteOk ? BON : MOYEN));
      m.push(new Mesure("cancel_maintien", tr("Maintien du cancel"), `${fx(v.cancel_maintien_ms)} ms`));
      const plage = Math.max(1e-6, an.cancel_profondeur_min - seuil);
      const profondeur = Math.max(0, Math.min(1, (-bas.y - seuil) / plage));
      const plancher = sc.cancel_profondeur_plancher;
      const sous = courbe(sc.courbe_cancel, cMs) * (plancher + (1 - plancher) * profondeur) * (coteOk ? 1 : sc.cancel_mauvais_cote);
      let conseil = trf("Cancel trop tardif ({ms} ms) : tire le stick vers le bas dès le 2e saut", { ms: fx(cMs) });
      let court = tr("Trop tard : tire vers le bas dès le 2e saut");
      if (nivTemps === BON && !profOk) {
        conseil = trf("Cancel pas assez vers le bas (Y {y}) : tire le stick à fond vers toi", { y: sx(bas.y, 2) });
        court = tr("Pas assez bas : tire le stick à fond vers toi");
      } else if (nivTemps === BON && !coteOk) {
        const memeCote = an.cancel_cote_ideal === "meme_cote";
        conseil = trf(memeCote
          ? "Cancel du mauvais côté ({cote}) : tire vers le bas du même côté que le flip"
          : "Cancel du mauvais côté ({cote}) : tire vers le bas du côté opposé au flip", { cote: libelles[cote] });
        court = tr(memeCote ? "Mauvais côté : tire du même côté que le flip" : "Mauvais côté : tire du côté opposé au flip");
      }
      crit.cancel = new Critere("cancel", tr("Cancel"), sous, pire(nivTemps, profOk && coteOk ? BON : MOYEN), conseil, court);
    }
  }

  // --- Avance du cancel et mouvement du stick au 2e appui ---
  const avance = t.type === FLIP ? avanceCancelMs(t, conf) : null;
  v.avance_cancel_ms = avance;
  const [vit, vy] = t.t2 !== null ? vitesseStick(t, t.t2, an.vitesse_fenetre_ms) : [0, 0];
  v.vitesse_2e_saut = vit;
  v.stick_stable = vit <= an.vitesse_stable_max;
  if (t.type === FLIP) {
    if (avance === null) m.push(new Mesure("avance", tr("Avance du cancel"), tr("non mesurée (stick pas redescendu)")));
    else {
      const quand = avance < 0 ? tr("baissé avant l'appui") : tr("baissé après l'appui");
      m.push(new Mesure("avance", tr("Avance du cancel"), `${sx(avance)} ms · ${quand}`, niveauAvance(avance, conf)));
      if (avance < an.avance_limite_ms && tropLarge && crit.angle && !horsAvant) {
        crit.angle = new Critere("angle", tr("Angle du flip (dû à l'anticipation)"), 1.0, INFO, "", tr("Dévié par l'anticipation du cancel"));
      }
    }
  }
  if (encoreBas && tropLarge && crit.angle && crit.angle.niveau !== INFO) {
    crit.angle.conseil = messageEncoreBas(t.y2);
    crit.angle.court = tr("Stick encore bas au 2e saut : remonte en diagonale");
  }
  let nivVit = BON;
  if (t.t2 !== null) {
    let etat, niv;
    if (vit <= an.vitesse_stable_max) [etat, niv] = [tr("stable"), BON];
    else if (vit <= an.vitesse_mouvement_min) [etat, niv] = [tr("bouge un peu"), MOYEN];
    else [etat, niv] = [tr("en mouvement"), MAUVAIS];
    if (niv !== BON && Math.abs(vy) >= 0.5 * vit) etat += vy < 0 ? " ↓" : " ↑";
    m.push(new Mesure("vitesse", tr("Stick au 2e appui"), `${etat} · ${fx(vit, 1)}/s`, sc.part_vitesse > 0 ? niv : INFO));
    nivVit = niv;
  }
  if (t.type === FLIP) {
    const part = sc.part_vitesse;
    const sAv = avance === null ? 1.0 : courbe(sc.courbe_avance, avance);
    const sVit = courbe(sc.courbe_vitesse, vit);
    const nivAv = avance === null ? BON : niveauAvance(avance, conf);
    const conseil = nivAv !== BON ? messageAnticipation(avance)
      : trf("Stick en mouvement au 2e appui ({v}/s) : pose le stick en diagonale, puis appuie sur Saut", { v: fx(vit, 1) });
    const court = nivAv !== BON ? tr("Baissé trop tôt : attends la diagonale pour sauter")
      : tr("En mouvement : pose le stick, puis saute");
    // part_vitesse = 0 : la vitesse du stick n'entre ni dans le sous-score ni dans le niveau.
    const nivCrit = part > 0 ? pire(nivAv, nivVit === BON ? BON : MOYEN) : nivAv;
    crit.avance = new Critere("avance", tr("Avance du cancel / stick au 2e appui"), (1 - part) * sAv + part * sVit,
      nivCrit, conseil, court);
  }

  // --- Boost ---
  const debut = entreeA(t, t.t1);
  const boostDepart = Boolean(debut && debut.boost);
  const duree = Math.max(1e-6, fin - t.t1);
  const pct = (100 * dureeVraie(t, (e) => e.boost, t.t1, fin)) / duree;
  const relache = boostDepart ? premierInstant(t, (e) => !e.boost, t.t1) : null;
  Object.assign(v, { boost_depart: boostDepart, boost_pourcentage: pct, boost_relache_ms: ms(relache) });
  const nivB = boostDepart && pct >= an.boost_pourcentage_min ? BON : boostDepart || pct >= 50 ? MOYEN : MAUVAIS;
  let txt = (boostDepart ? tr("tenu au départ") : tr("pas tenu au départ")) + ` · ${fx(pct)} %`;
  if (relache !== null) txt += " · " + trf("lâché à {ms} ms", { ms: fx(ms(relache)) });
  m.push(new Mesure("boost", tr("Boost"), txt, nivB));
  const sousB = (boostDepart ? 0.5 : 0) + 0.5 * courbe(sc.courbe_boost, pct);
  let conseilB, courtB;
  if (!boostDepart) {
    conseilB = tr("Boost pas tenu au départ : appuie sur Boost avant le 1er saut et garde-le");
    courtB = tr("Pas tenu au départ : appuie avant le 1er saut");
  } else if (relache !== null) {
    conseilB = trf("Boost lâché trop tôt ({ms} ms) : garde-le pendant tout le flip", { ms: fx(ms(relache)) });
    courtB = tr("Lâché trop tôt : garde-le tout le flip");
  } else {
    conseilB = tr("Garde le boost pendant tout le flip");
    courtB = tr("Garde-le tout le flip");
  }
  crit.boost = new Critere("boost", tr("Boost"), sousB, nivB, conseilB, courtB);

  const accel = Boolean(debut && debut.accel);
  v.accel_depart = accel;
  m.push(new Mesure("accel", tr("Accélérateur au départ"), accel ? tr("oui") : tr("non"), accel ? BON : MOYEN));

  // --- Air roll ---
  const tRoll = premierInstant(t, (e) => e.air_roll, t.t1);
  const rollS = dureeVraie(t, (e) => e.air_roll, t.t1, fin);
  Object.assign(v, { air_roll_debut_ms: ms(tRoll), air_roll_duree_ms: rollS * 1000 });
  if (t.type === FLIP) {
    if (tRoll === null) {
      m.push(new Mesure("air_roll", tr("Air roll"), tr("pas tenu"), MAUVAIS));
      crit.air_roll = new Critere("air_roll", tr("Air roll"), 0, MAUVAIS, tr("Pas d'air roll : tiens Air roll après le flip pour atterrir droit"),
        tr("Absent : tiens Air roll dès le cancel"));
    } else {
      const eRoll = t.entrees.find((e) => e.t >= tRoll && e.air_roll);
      const quel = eRoll ? (eRoll.roll_g ? "gauche" : eRoll.roll_d ? "droite" : "libre") : "";
      const apresT2 = (tRoll - t.t2) * 1000;
      const ok = apresT2 <= an.air_roll_delai_max_ms && rollS * 1000 >= an.air_roll_duree_min_ms;
      m.push(new Mesure("air_roll", tr("Air roll"), trf("{quel} · dès {debut} ms · {duree} ms", { quel: tr(quel), debut: fx(ms(tRoll)), duree: fx(rollS * 1000) }), ok ? BON : MOYEN));
      crit.air_roll = new Critere("air_roll", tr("Air roll"), ok ? 1.0 : sc.air_roll_moyen, ok ? BON : MOYEN,
        trf("Air roll trop tard ou trop court ({apres} ms après le 2e saut, {duree} ms) : tiens-le dès le cancel", { apres: fx(apresT2), duree: fx(rollS * 1000) }),
        tr("Trop tard ou trop court : tiens-le dès le cancel"));
    }
  }

  // --- Score et verdict ---
  if (t.type === DOUBLE_SAUT) {
    const msg = trf("Double saut : pousse le stick plus loin au 2e saut (amplitude {amp} < zone morte {zm})", { amp: fx(t.amplitude2, 2), zm: g(conf.jeu.zone_morte_dodge) });
    const court = tr("Double saut : pousse le stick plus loin");
    crit.angle = new Critere("angle", tr("Flip (double saut)"), 0, MAUVAIS, msg, court);
    crit.cancel = new Critere("cancel", tr("Cancel"), 0, MAUVAIS, msg, court);
    crit.avance = new Critere("avance", tr("Avance du cancel / stick au 2e appui"), 0, MAUVAIS, msg, court);
    crit.air_roll = new Critere("air_roll", tr("Air roll"), 0, MAUVAIS, msg, court);
  }
  const ordonne = {};
  for (const c of CRITERES) if (c in crit) ordonne[c] = crit[c];
  crit = ordonne;
  const [brut, detail] = calculerScore(crit, avertissements, sc);
  let score = Math.round(Math.max(0, Math.min(100, brut)));
  // round() de Python sur un demi exact : au pair
  const b2 = Math.max(0, Math.min(100, brut));
  if (Math.abs(b2 % 1) === 0.5) score = 2 * Math.round(b2 / 2);
  v.score_formule = FORMULE_SCORE;
  let verdict, niveau;
  if (t.type === DOUBLE_SAUT) {
    verdict = crit.angle.conseil;
    niveau = MAUVAIS;
  } else {
    const principal = detail.find((p) => (p.niveau === MOYEN || p.niveau === MAUVAIS) && !p.cle.startsWith("avert"));
    if (!principal) [verdict, niveau] = [tr("Excellent speedflip !"), BON];
    else [verdict, niveau] = [principal.conseil, principal.niveau];
    if (horsAvant) {
      const cap = a > an.arriere_min ? an.score_max_arriere : an.score_max_cote;
      score = Math.min(score, cap);
      niveau = MAUVAIS;
      if (tropTot !== null) {
        verdict = trf("Stick tiré vers le bas avant le 2e saut ({ms} ms trop tôt) : appuie sur Saut pendant que le stick est en diagonale avant, PUIS tire vers le bas", { ms: fx(tropTot) });
      } else if (encoreBas) verdict = messageEncoreBas(t.y2);
      else if (avance !== null && avance < an.avance_limite_ms) verdict = messageAnticipation(avance);
      else verdict = trf("{flip} ({a}°) : au 2e saut, le stick doit être en diagonale avant (11 h ou 1 h)", { flip: tr(`Flip ${genre}`), a: sx(t.angle2) });
    }
  }
  v.score = score;
  const [resultat, nivRes] = resultatProbable(t, v, conf);
  v.resultat = resultat;
  return new Analyse({ score, verdict, niveau_verdict: niveau, mesures: m, v, resultat, niveau_resultat: nivRes, avertissements, detail });
}

export function resultatProbable(t, v, conf) {
  if (t.type === DOUBLE_SAUT) return ["Double saut", MAUVAIS];
  const genre = v.genre ?? "";
  if (v.hors_avant) return [`Flip ${genre}`, MAUVAIS];
  const c = v.cancel_ms ?? null;
  if (genre === "avant") return [c === null ? "Flip avant" : "Flip avant annulé", MAUVAIS];
  const r = conf.resultat;
  if (c === null || c > r.partiel_cancel_max_ms) return ["Flip diagonal", MAUVAIS];
  if (c <= r.speedflip_cancel_max_ms) return ["Speedflip", BON];
  return ["Speedflip partiel", MOYEN];
}

// ----------------------------------------------------------------------------
// Classement pour le mode match
export function cancelTente(t, conf) {
  if (t.t2 === null) return false;
  const mt = conf.match;
  const fin = t.t2 + mt.cancel_tente_max_ms / 1000;
  let profond = mt.cancel_profond_y;
  let essais;
  if (t.type === DOUBLE_SAUT) {
    profond = Math.max(profond, mt.double_saut_cancel_y);
    essais = [[profond, fin]];
  } else {
    essais = [[mt.cancel_tente_y, t.t2 + mt.cancel_tente_rapide_ms / 1000], [profond, fin]];
  }
  const maintien = mt.cancel_tente_maintien_ms / 1000;
  const es = t.entrees.filter((e) => e.t > t.t2);
  const e0 = entreeA(t, t.t2);
  if (e0 !== null) es.unshift(e0);
  for (const [seuil, limite] of essais) {
    for (let i = 0; i < es.length; i++) {
      const e = es[i];
      if (e.t > limite) break;
      if (e.y >= -seuil) continue;
      let sortie = null;
      for (let j = i + 1; j < es.length; j++) if (es[j].y >= -seuil) { sortie = es[j]; break; }
      if (sortie === null || sortie.t - e.t >= maintien) return true;
    }
  }
  return false;
}

export function doubleSautPlausible(t, conf) {
  const mt = conf.match;
  return t.amplitude2 >= mt.double_saut_amplitude_min && t.y2 > 0 && Math.abs(t.angle2) <= mt.angle_max_speedflip;
}

export function ressembleSpeedflip(t, conf, enCours = false) {
  if (!(t.type === FLIP || t.type === DOUBLE_SAUT) || t.t2 === null) return false;
  const mt = conf.match;
  if (!enCours && !cancelTente(t, conf)) return false;
  if ((t.t2 - t.t1) * 1000 > mt.delai_max_speedflip_ms) return false;
  if (t.type === DOUBLE_SAUT && !doubleSautPlausible(t, conf)) return false;
  if (t.type === FLIP && Math.abs(t.angle2) > mt.angle_max_speedflip) {
    if (stickTireTropTot(t, conf) === null) return false;
  }
  if (mt.boost_requis) {
    const debut = entreeA(t, t.t1);
    if (!(debut && debut.boost)) return false;
  }
  return true;
}

export function estCandidat(t, conf, enCours = false) {
  if (t.t2 === null) return false;
  if (t.type === DOUBLE_SAUT && !doubleSautPlausible(t, conf)) return false;
  if (enCours) return ressembleSpeedflip(t, conf, true) && cancelTente(t, conf);
  return ressembleSpeedflip(t, conf);
}

/**
 * Pourquoi un essai de speedflip est écarté en mode match (texte à montrer), ou null.
 * Seulement pour un vrai essai (2e saut + essai de cancel) qui ne compte pas : un saut de jeu
 * ordinaire reste ignoré sans rien dire. Cas typique : mode match resté actif, entraînement
 * sans le jeu et sans boost.
 */
export function raisonEcartee(t, conf) {
  if (t.t2 === null || !(t.type === FLIP || t.type === DOUBLE_SAUT) || t.candidat || !cancelTente(t, conf)) return null;
  const mt = conf.match;
  const debut = entreeA(t, t.t1);
  if (mt.boost_requis && !(debut && debut.boost)) return tr("boost pas tenu au 1er saut");
  const delai = (t.t2 - t.t1) * 1000;
  if (delai > mt.delai_max_speedflip_ms) {
    return trf("2e saut trop tardif ({ms} ms > {max} ms)", { ms: Math.round(delai), max: mt.delai_max_speedflip_ms });
  }
  if (t.type === DOUBLE_SAUT) return tr("double saut avec le stick pas vers l'avant");
  return tr("flip pas vers l'avant");
}

/**
 * Mode match : faut-il signaler les essais écartés ? `suite` = [nombre, t1 du dernier, raison].
 * En vrai match, des flips de jeu sans boost ressemblent parfois à un essai, mais isolés : on ne
 * parle qu'après `[match] ecartes_avant_message` essais écartés d'affilée pour la même raison,
 * chacun moins de `ecartes_ecart_max_ms` après le précédent, sans autre saut entre eux.
 * Renvoie [nouvelle suite, raison à dire ou null].
 */
export function suivreEcartees(suite, t, conf) {
  const mt = conf.match;
  const nMin = mt.ecartes_avant_message ?? 3;
  if (nMin <= 0) return [[0, null, null], null];
  const raison = raisonEcartee(t, conf);
  if (raison === null) return [[0, null, null], null];
  let [n, dernier, avant] = suite;
  if (dernier === null || avant !== raison || (t.t1 - dernier) * 1000 > (mt.ecartes_ecart_max_ms ?? 5000)) n = 0;
  n += 1;
  return [[n, t.t1, raison], n >= nMin ? raison : null];
}

export function estKickoffProbable(t, conf) {
  const debut = entreeA(t, t.t1);
  if (!(debut && debut.boost && debut.accel)) return false;
  const calme = conf.match.calme_avant_kickoff_ms / 1000;
  return t.t_saut_precedent === null || t.t1 - t.t_saut_precedent >= calme;
}

/** Remplit t.analyse, t.kickoff et t.candidat. */
export function classer(t, conf) {
  t.kickoff = estKickoffProbable(t, conf);
  t.candidat = estCandidat(t, conf);
  if (t.type === FLIP || t.type === DOUBLE_SAUT) t.analyse = analyser(t, conf);
}
