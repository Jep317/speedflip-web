// Exercice « Métronome » : le rythme du speedflip.
// Une mesure = un décompte de 2 clics, puis 4 temps sonores à jouer en même temps :
//   1. Boost  2. 1er saut  3. Flip (2e appui sur Saut)  4. Tirer (stick sous −seuil)

import * as geo from "../geometrie.js";
import { BON, MAUVAIS, MOYEN } from "../analyse.js";
import { entreeA } from "../mesures.js";
import { BLEU, JAUNE, LIGNE, ORANGE, ROUGE, TEXTE, TEXTE_DOUX, VERT, Rect, avecAlpha, draw, texte } from "../theme.js";
import { Exercice, Retour } from "./base.js";
import { enZone } from "./outils.js";
import { fx, g, sx } from "../outils.js";
import { tr, trf } from "../langue.js";

const ACTIONS = ["Boost", "1er saut", "Flip", "Tirer"];
const SONS_TEMPS = ["t1", "t2", "t3", "t4"];
const DEMI_IMAGE_S = 0.008;
const GARDE_S = 6.0;

class Mesure {
  constructor({ t0, decompte, temps, tolerance, fin, temps_pre = null }) {
    Object.assign(this, { t0, decompte, temps, tolerance, fin, temps_pre });
    this.sons = [];
    this.actions = [null, null, null, null];
    this.double_saut = false;
    this.flip_xy = null;
    this.action_pre = null;
    this.pre_bas = false;
  }

  get debut_fenetre() {
    return this.t0 + 1.5 * this.decompte;
  }

  ecartsMs() {
    return this.actions.map((a, i) => (a === null ? null : Math.round((a - this.temps[i]) * 1000 * 10) / 10));
  }
}

export class Metronome extends Exercice {
  constructor(conf) {
    super(conf);
    this.cle = "metronome";
    this.bandeau = true;
    this.hauteur_bandeau = 0.17;
    const m = conf.metronome;
    this.intervalles = m.intervalles_ms.map((x) => Number(x) / 1000);
    const n = Math.max(1, Math.trunc(m.paliers));
    const dep = Number(m.ralenti_depart), fin = Number(m.ralenti_final);
    this.facteurs = n === 1 ? [dep] : Array.from({ length: n }, (_, i) => dep * (fin / dep) ** (i / (n - 1)));
    this.nb_niveaux = n;
    this.pour_monter = Math.max(1, Math.trunc(m.reussites_pour_monter));
    this.tolerance_s = m.tolerance_ms / 1000;
    this.repos_s = m.repos_ms / 1000;
    this.latence_s = m.latence_audio_ms / 1000;
    this.avec_pre = Boolean(m.temps_pre_orientation);
    this.position_pre = Number(m.position_pre_orientation);
    this.entrees = [];
    this.mesure = null;
    this.precedente = null;
    this.prochaine = null;
    this.maintenant = 0;
  }

  ralenti() {
    return this.facteurs[this.niveau - 1];
  }

  explicationAvance() {
    return tr("Métronome : en plus du rythme, le flip (temps 3) doit partir dans la zone diagonale (11 h ou 1 h), d'un seul mouvement.");
  }

  libelleNiveau() {
    const r = this.ralenti();
    return Math.abs(r - 1) < 1e-6 ? tr("tempo réel !") : trf("tempo ×{r}.", { r: fx(r, 1) });
  }

  consigne() {
    const r = this.ralenti();
    const tempo = Math.abs(r - 1) < 1e-6 ? tr("tempo réel") : trf("ralenti ×{r}", { r: fx(r, 1) });
    const pre = this.avec_pre ? " " + tr("P (facultatif) : pré-orientation vers le côté opposé au flip.") : "";
    const avance = this.avance ? " " + tr("Mode avancé : le flip doit partir dans la zone diagonale.") : "";
    return tr("Après les 2 clics du décompte, joue les 4 temps : 1 Boost, 2 1er saut, 3 Flip (2e saut en diagonale), 4 Tirer (stick vers le bas).")
      + pre + " " + trf("Relâche tout entre deux mesures. ({tempo})", { tempo }) + avance + this.texteProgression();
  }

  nouvelleMesure(t0) {
    const r = this.ralenti();
    const i = this.intervalles.map((x) => x * r);
    const d = Math.max(0.3, i[0]);
    const t1 = t0 + 2 * d;
    const temps = [t1, t1 + i[0], t1 + i[0] + i[1], t1 + i[0] + i[1] + i[2]];
    const tol = this.tolerance_s * r;
    const m = new Mesure({ t0, decompte: d, temps, tolerance: tol, fin: temps[3] + Math.max(0.35, 3 * tol) });
    m.sons = [[t0 - this.latence_s, "decompte", false], [t0 + d - this.latence_s, "decompte", false]];
    temps.forEach((t, k) => m.sons.push([t - this.latence_s, SONS_TEMPS[k], false]));
    if (this.avec_pre) {
      m.temps_pre = temps[1] + this.position_pre * i[1];
      m.sons.push([m.temps_pre - this.latence_s, "tp", false]);
      m.sons.sort((a, b) => a[0] - b[0]);
    }
    return m;
  }

  tic(maintenant) {
    this.maintenant = maintenant;
    if (this.mesure === null) {
      if (this.prochaine === null) this.prochaine = maintenant + 1.0;
      if (maintenant >= this.prochaine) this.mesure = this.nouvelleMesure(this.prochaine);
    }
    if (this.mesure !== null) {
      for (const son of this.mesure.sons) {
        if (!son[2] && maintenant >= son[0] - DEMI_IMAGE_S) {
          son[2] = true;
          if (maintenant - son[0] < 0.1) this.sons_a_jouer.push(son[1]);
        }
      }
    }
  }

  traiter(e) {
    this.entrees.push(e);
    let n = 0;
    while (this.entrees.length - n > 1 && this.entrees[n + 1].t < e.t - GARDE_S) n++;
    if (n) this.entrees.splice(0, n);
    return null;
  }

  avancer(t) {
    const m = this.mesure;
    if (m === null || t < m.fin) return null;
    this.mesure = null;
    this.precedente = m;
    this.prochaine = m.fin + this.repos_s;
    return this._juger(m);
  }

  mesurer(m) {
    const seuil = this.conf.speedflip.seuil_cancel_y;
    const hist = { entrees: [...this.entrees] };
    const avant = entreeA(hist, m.debut_fenetre);
    let boostPrec = Boolean(avant && avant.boost);
    let sautPrec = Boolean(avant && avant.saut);
    const sauts = [];
    for (const e of this.entrees) {
      if (!(m.debut_fenetre < e.t && e.t <= m.fin)) continue;
      if (e.boost && !boostPrec && m.actions[0] === null) m.actions[0] = e.t;
      if (e.saut && !sautPrec) sauts.push(e);
      boostPrec = e.boost;
      sautPrec = e.saut;
    }
    if (sauts.length) m.actions[1] = sauts[0].t;
    if (sauts.length > 1) {
      m.actions[2] = sauts[1].t;
      m.flip_xy = [sauts[1].x, sauts[1].y];
      const jeu = this.conf.jeu;
      m.double_saut = !geo.depasseZoneMorteDodge(sauts[1].x, sauts[1].y, jeu.zone_morte_dodge, jeu.forme_zone_morte_dodge);
    }
    const po = this.conf.pre_orientation;
    if (sauts.length > 1 && Math.abs(sauts[1].x) >= 0.05 && m.actions[1] !== null) {
      const cote = sauts[1].x > 0 ? 1 : -1;
      const pendant = this.entrees.filter((e) => m.actions[1] <= e.t && e.t < m.actions[2] && e.x * cote <= -po.x_min);
      if (pendant.length) {
        m.action_pre = pendant[0].t;
        m.pre_bas = Math.min(...pendant.map((e) => e.y)) < po.y_bas;
      }
    }
    let depuis = m.actions[1] !== null ? m.actions[1] : m.debut_fenetre;
    const limiteHaut = m.actions[2] !== null ? m.actions[2] : m.fin;
    const hauts = this.entrees.filter((e) => depuis <= e.t && e.t <= limiteHaut && e.y >= this.conf.analyse.avance_y_min).map((e) => e.t);
    if (hauts.length) depuis = hauts[hauts.length - 1];
    const e0 = entreeA(hist, depuis);
    if (e0 !== null && e0.y < -seuil) m.actions[3] = depuis;
    else {
      const e = this.entrees.find((x) => depuis < x.t && x.t <= m.fin && x.y < -seuil);
      m.actions[3] = e ? e.t : null;
    }
  }

  niveauEcart(ecartMs, m) {
    const tol = Math.round(m.tolerance * 1000 * 10) / 10;
    return Math.abs(ecartMs) <= tol ? BON : Math.abs(ecartMs) <= 2 * tol ? MOYEN : MAUVAIS;
  }

  _juger(m) {
    this.mesurer(m);
    const ecarts = m.ecartsMs();
    const tol = Math.round(m.tolerance * 1000 * 10) / 10;
    let details = ACTIONS.map((nom, i) => `${tr(nom)} ` + (ecarts[i] === null ? "—" : sx(ecarts[i]))).join(" · ");
    details += " " + trf("ms (tolérance ±{tol})", { tol: fx(tol) });
    if (m.temps_pre !== null) {
      if (m.action_pre !== null) {
        details += ` · ${tr("pré-orient.")} ${sx((m.action_pre - m.temps_pre) * 1000)}`;
        if (m.pre_bas) details += " " + tr("(trop basse)");
      } else {
        details += " · " + tr("pré-orient. — (facultative)");
      }
    }
    if (m.double_saut) details += " · " + tr("2e saut = double saut");
    const manque = ACTIONS.filter((_, i) => ecarts[i] === null).map(tr);
    const presents = ecarts.filter((e) => e !== null);
    const score = (presents.reduce((s, e) => s + Math.max(0, 1 - Math.abs(e) / (2 * tol)), 0) / 4) * 100;
    if (manque.length === 4) return new Retour(tr("Rien joué sur cette mesure."), false, MAUVAIS, { score: 0, details });
    if (manque.length) return new Retour(trf("Il manque : {quoi}.", { quoi: manque.join(", ") }), false, MAUVAIS, { score, details });
    if (this.avance) {
      const ang = geo.angleDeg(...m.flip_xy);
      details += " · " + trf("flip à {a}° ({h})", { a: sx(ang), h: geo.angleVersHorloge(ang) });
      if (m.double_saut) return new Retour(tr("Flip raté : double saut, le stick était trop près du centre au 2e appui."), false, MAUVAIS, { score, details });
      if (!enZone(this.conf, ...m.flip_xy)) {
        const sp = this.conf.speedflip;
        return new Retour(trf("Flip hors de la zone ({a}°) : vise {min}–{max}° à gauche ou à droite.", { a: sx(ang), min: g(sp.angle_ideal_min), max: g(sp.angle_ideal_max) }),
          false, MAUVAIS, { score, details });
      }
    }
    let pireI = 0;
    for (let i = 1; i < 4; i++) if (Math.abs(ecarts[i]) > Math.abs(ecarts[pireI])) pireI = i;
    const e = ecarts[pireI];
    if (Math.abs(e) <= tol) return new Retour(trf("En rythme ! (score {s})", { s: fx(score) }), true, BON, { score, details });
    const modele = e < 0 ? "{action} {ms} ms en avance" : "{action} {ms} ms en retard";
    let txt = trf(modele, { action: tr(ACTIONS[pireI]), ms: fx(Math.abs(e)) });
    if (pireI === 3 && ecarts[3] < 0) txt += tr(" : tu tires avant le temps (anticipation du cancel).");
    else if (pireI === 2 && e > 0) txt += tr(" : enchaîne le 2e saut plus vite.");
    else txt += ".";
    return new Retour(txt, false, this.niveauEcart(e, m), { score, details });
  }

  dessinerBandeau(ctx, rect, polices, maintenant) {
    const m = this.mesure || this.precedente;
    const p = polices.get(Math.max(13, Math.floor(rect.height / 9)), true);
    const pPetit = polices.get(Math.max(12, Math.floor(rect.height / 11)));
    if (m === null) {
      texte(ctx, p, tr("La première mesure commence dans un instant…"), TEXTE_DOUX, rect.center, "center");
      return;
    }
    const zone = new Rect(rect.left + 20, rect.top + 10, rect.width - 40, rect.height - 20);
    const debut = m.t0 - 0.1, fin = m.fin;
    const X = (t) => zone.left + ((t - debut) / (fin - debut)) * zone.width;

    const axe = zone.top + Math.trunc(zone.height * 0.48);
    draw.line(ctx, LIGNE, [zone.left, axe], [zone.right, axe], 3);
    for (let k = 0; k < 2; k++) draw.circle(ctx, TEXTE_DOUX, [Math.trunc(X(m.t0 + k * m.decompte)), axe], 5);
    if (this.mesure === null && this.prochaine !== null) {
      texte(ctx, pPetit, trf("prochaine mesure dans {s} s", { s: fx(Math.max(0, this.prochaine - maintenant), 1) }), TEXTE_DOUX, [zone.left, zone.top]);
    }
    const hautLib = p.get_linesize();
    m.temps.forEach((t, i) => {
      const x0 = X(t - m.tolerance), x1 = X(t + m.tolerance);
      draw.rect(ctx, avecAlpha(VERT, 60), new Rect(x0, axe - 11, Math.max(1, Math.trunc(x1 - x0)), 22));
      const x = X(t);
      draw.line(ctx, TEXTE, [x, axe - 16], [x, axe + 16], 3);
      const yLib = axe - 18 - (i % 2 ? hautLib : 0);
      texte(ctx, p, `${i + 1}`, TEXTE, [x, yLib], "midbottom");
    });
    if (m.temps_pre !== null) {
      const x = X(m.temps_pre);
      draw.line(ctx, BLEU, [x, axe - 10], [x, axe + 10], 2);
      texte(ctx, pPetit, "P", BLEU, [x, axe - 12 - 2 * hautLib], "midbottom");
    }
    const jouee = m === this.precedente ? m : this._actionsEnDirect(m);
    const ecarts = jouee.ecartsMs();
    jouee.actions.forEach((a, i) => {
      if (a === null) return;
      const coul = { [BON]: VERT, [MOYEN]: ORANGE, [MAUVAIS]: ROUGE }[this.niveauEcart(ecarts[i], m)];
      const x = X(a);
      draw.polygon(ctx, coul, [[x, axe + 6], [x - 8, axe + 20], [x + 8, axe + 20]]);
      const yVal = axe + 22 + (i % 2 ? pPetit.get_linesize() : 0);
      texte(ctx, pPetit, sx(ecarts[i]), coul, [x, yVal], "midtop");
    });
    if (jouee.action_pre !== null && m.temps_pre !== null) {
      const x = X(jouee.action_pre);
      draw.polygon(ctx, jouee.pre_bas ? ORANGE : BLEU, [[x, axe + 6], [x - 6, axe + 16], [x + 6, axe + 16]]);
    }
    if (this.mesure !== null) {
      const x = X(Math.min(Math.max(maintenant, debut), fin));
      draw.line(ctx, JAUNE, [x, zone.top], [x, zone.bottom], 3);
    }
  }

  _actionsEnDirect(m) {
    const copie = new Mesure({ t0: m.t0, decompte: m.decompte, temps: m.temps, tolerance: m.tolerance, fin: m.fin, temps_pre: m.temps_pre });
    this.mesurer(copie);
    return copie;
  }
}
