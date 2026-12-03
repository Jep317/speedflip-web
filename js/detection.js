// Détection des tentatives de speedflip (machine à états tolérante).
//
// États :
//   REPOS   : aucune tentative. On garde un historique glissant (~500 ms)
//             pour voir la préparation (boost, position du stick).
//   SAUT1   : 1er saut fait, on attend le 2e appui (fenêtre ~1,25 s).
//   APRES   : 2e saut fait (flip ou double saut), on enregistre la suite
//             jusqu'à ~1,2 s, ou plus tôt si tout revient au neutre.
//
// Règle d'or : ne jamais rater une tentative parce qu'elle est mal faite.
// Un double saut est une tentative (ratée), pas un non-événement. Un 1er saut
// sans 2e saut est clos en « saut simple ».
//
// Le détecteur ne lit pas l'horloge lui-même : il travaille sur les horodatages
// des entrées (`ajouter`) et sur l'heure qu'on lui passe (`avancer`).

import * as geo from "./geometrie.js";

export const FLIP = "flip";
export const DOUBLE_SAUT = "double_saut";
export const SAUT_SIMPLE = "saut_simple";
export const EN_COURS = "en_cours";

export class Tentative {
  constructor({ numero, t1, entrees = [], t_saut_precedent = null }) {
    this.numero = numero;
    this.t1 = t1;                       // appui du 1er saut (s)
    this.entrees = entrees;             // historique avant + tentative
    this.t1_relache = null;
    this.t2 = null;                     // appui du 2e saut
    this.t2_relache = null;
    this.x2 = 0.0;                      // stick au moment du 2e saut
    this.y2 = 0.0;
    this.type = EN_COURS;
    this.t_fin = null;
    this.appui_tardif = null;           // saut simple suivi d'un appui juste trop tard
    this.t_saut_precedent = t_saut_precedent;  // dernier appui sur Saut avant cette tentative
    // Remplis à la clôture par l'application (voir analyse.js)
    this.analyse = null;
    this.kickoff = false;
    this.candidat = true;
    this._debut_neutre = null;
  }

  get terminee() {
    return this.t_fin !== null;
  }

  get angle2() {
    return geo.angleDeg(this.x2, this.y2);
  }

  get amplitude2() {
    return geo.amplitude(this.x2, this.y2);
  }

  /** Instant `t` en ms relatives au 1er saut (0 = 1er saut). */
  ms(t) {
    return t === null || t === undefined ? null : (t - this.t1) * 1000;
  }

  /** Copie superficielle (comme dataclasses.replace). */
  copie(changements = {}) {
    const c = Object.create(Tentative.prototype);
    Object.assign(c, this, changements);
    return c;
  }
}

export class Detecteur {
  constructor(conf) {
    const d = conf.detection;
    this.historique_s = d.historique_avant_ms / 1000;
    this.fenetre_s = d.fenetre_2e_saut_ms / 1000;
    this.duree_apres_s = d.duree_apres_2e_saut_ms / 1000;
    this.fin_neutre_s = d.fin_neutre_ms / 1000;
    this.seuil_neutre = d.seuil_neutre;
    this.appui_tardif_s = d.marge_appui_tardif_ms / 1000;
    this.zone_morte = conf.jeu.zone_morte_dodge;
    this.forme = conf.jeu.forme_zone_morte_dodge;

    this.courante = null;
    this._historique = [];
    this._saut_precedent = false;
    this._derniere_simple = null;
    this._compteur = 0;
    this._dernier_appui = null;
    this._dernier_appui_avant = null;
  }

  /** Traite une nouvelle entrée. Renvoie les tentatives qui viennent de se terminer. */
  ajouter(e) {
    const terminees = this.avancer(e.t);
    const front = e.saut && !this._saut_precedent;
    this._saut_precedent = e.saut;
    this._historiser(e);
    const c = this.courante;
    if (front) {
      this._dernier_appui_avant = this._dernier_appui;
      this._dernier_appui = e.t;
    }

    if (c === null) {
      if (front) {
        this._noterAppuiTardif(e.t);
        this._demarrer(e);
      }
      return terminees;
    }

    if (c.t2 === null) {                          // --- état SAUT1
      c.entrees.push(e);
      if (!e.saut && c.t1_relache === null) c.t1_relache = e.t;
      if (front) {
        c.t2 = e.t;
        c.x2 = e.x;
        c.y2 = e.y;
        const flip = geo.depasseZoneMorteDodge(e.x, e.y, this.zone_morte, this.forme);
        c.type = flip ? FLIP : DOUBLE_SAUT;
      }
      return terminees;
    }

    // --- état APRES
    if (front) {
      terminees.push(this._clore(e.t));
      this._demarrer(e);
      return terminees;
    }
    c.entrees.push(e);
    if (!e.saut && c.t2_relache === null) c.t2_relache = e.t;
    if (this._estNeutre(e)) {
      if (c._debut_neutre === null) c._debut_neutre = e.t;
    } else {
      c._debut_neutre = null;
    }
    return terminees;
  }

  /** Clôt la tentative en cours si un délai est écoulé à l'instant `t`. */
  avancer(t) {
    const c = this.courante;
    if (c === null) return [];
    if (c.t2 === null) {
      if (t - c.t1 > this.fenetre_s) {
        c.type = SAUT_SIMPLE;
        this._derniere_simple = c;
        return [this._clore(c.t1 + this.fenetre_s)];
      }
      return [];
    }
    if (t - c.t2 >= this.duree_apres_s) return [this._clore(c.t2 + this.duree_apres_s)];
    if (this.fin_neutre_s > 0 && c._debut_neutre !== null && t - c._debut_neutre >= this.fin_neutre_s) {
      return [this._clore(c._debut_neutre + this.fin_neutre_s)];
    }
    return [];
  }

  _demarrer(e) {
    this._compteur += 1;
    const avant = this._historique.filter((h) => h.t < e.t);
    this.courante = new Tentative({
      numero: this._compteur, t1: e.t, entrees: [...avant, e], t_saut_precedent: this._dernier_appui_avant,
    });
    if (!e.saut) this.courante.t1_relache = e.t;
  }

  _clore(tFin) {
    const c = this.courante;
    c.t_fin = tFin;
    if (c.type === EN_COURS) c.type = SAUT_SIMPLE;
    this.courante = null;
    return c;
  }

  _historiser(e) {
    this._historique.push(e);
    const limite = e.t - this.historique_s;
    // On garde une entrée plus ancienne que la limite : c'est l'état au début de la fenêtre.
    let n = 0;
    while (this._historique.length - n > 1 && this._historique[n + 1].t <= limite) n++;
    if (n) this._historique.splice(0, n);
  }

  _noterAppuiTardif(t) {
    const s = this._derniere_simple;
    if (s !== null && t - s.t1 <= this.fenetre_s + this.appui_tardif_s) s.appui_tardif = t;
    this._derniere_simple = null;
  }

  _estNeutre(e) {
    // Accélérateur et boost ignorés : en match on les garde après le speedflip.
    return geo.amplitude(e.x, e.y) < this.seuil_neutre && !(e.saut || e.air_roll);
  }
}
