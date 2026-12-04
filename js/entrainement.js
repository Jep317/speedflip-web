// Mode entraînement sans le jeu : compte à rebours 3-2-1-GO, ralenti / pas à pas, objectif.

import { DOUBLE_SAUT, EN_COURS, FLIP } from "./detection.js";
import { tr } from "./langue.js";

const TEMPS = ["3", "2", "1"];

/** « 3, 2, 1, GO » comme un kickoff, et temps de réaction. */
export class CompteARebours {
  constructor(conf) {
    const en = conf.entrainement;
    this.duree = en.duree_compte_ms / 1000;
    this.auto = Boolean(en.compte_auto);
    this.pause = en.pause_entre_kickoffs_ms / 1000;
    this.attente_max = en.attente_max_ms / 1000;
    this.actif = false;
    this.debut = this.go = this.prochain = null;
    this._reinitialiser();
  }

  _reinitialiser() {
    this.sons_joues = new Set();
    this.reaction = null;
    this.anticipe = false;
    this.faux_depart = false;
    this.lie = false;
    this._etat_go_vu = false;
    this._prec = null;
  }

  basculer(maintenant) {
    if (this.actif) this.arreter();
    else {
      this.actif = true;
      this.lancer(maintenant);
    }
  }

  arreter() {
    this.actif = false;
    this.debut = this.go = this.prochain = null;
  }

  lancer(maintenant) {
    this._reinitialiser();
    this.debut = maintenant;
    this.go = maintenant + TEMPS.length * this.duree;
    this.prochain = null;
  }

  /** Sons à jouer maintenant ; relance automatique. */
  tic(maintenant) {
    if (!this.actif) return [];
    if (this.prochain !== null) {
      if (maintenant >= this.prochain) this.lancer(maintenant);
      else return [];
    }
    const sons = [];
    for (let k = 0; k < TEMPS.length; k++) {
      if (maintenant >= this.debut + k * this.duree && !this.sons_joues.has(k)) {
        this.sons_joues.add(k);
        if (maintenant - (this.debut + k * this.duree) < 0.15) sons.push("compte");
      }
    }
    if (maintenant >= this.go && !this.sons_joues.has("go")) {
      this.sons_joues.add("go");
      if (maintenant - this.go < 0.15) sons.push("go");
    }
    if (!this.lie && maintenant > this.go + this.attente_max) this._suivant(maintenant);
    return sons;
  }

  _suivant(maintenant) {
    if (this.auto) {
      this.prochain = maintenant + this.pause;
      this.debut = this.go = null;
    } else {
      this.arreter();
    }
  }

  affichage(maintenant) {
    if (!this.actif || this.go === null || maintenant < this.debut) return null;
    if (maintenant < this.go) return TEMPS[Math.min(TEMPS.length - 1, Math.floor((maintenant - this.debut) / this.duree))];
    if (maintenant < this.go + 0.8) return tr("GO !");
    return null;
  }

  entree(e) {
    if (!this.actif || this.go === null) {
      this._prec = e;
      return;
    }
    const p = this._prec;
    const front = (nom) => e[nom] && !(p !== null && p[nom]);
    if (e.t < this.go) {
      if (front("saut")) this.faux_depart = true;
    } else {
      if (!this._etat_go_vu) {
        this._etat_go_vu = true;
        this.anticipe = Boolean(p !== null && p.t < this.go && (p.boost || p.accel));
      }
      if (this.reaction === null && !this.anticipe && (front("boost") || front("accel") || front("saut"))) {
        this.reaction = e.t - this.go;
      }
    }
    this._prec = e;
  }

  /** Donne le départ (GO) à la 1re tentative qui le suit. */
  lier(t, maintenant) {
    if (!this.actif || this.go === null || this.lie || !(t.type === FLIP || t.type === DOUBLE_SAUT)) return false;
    if (!(this.debut <= t.t1 && t.t1 <= this.go + this.attente_max)) return false;
    this.lie = true;
    t.depart = {
      reaction_ms: this.reaction === null ? null : Math.round(this.reaction * 1000 * 10) / 10,
      go_saut1_ms: Math.round((t.t1 - this.go) * 1000 * 10) / 10,
      anticipe: this.anticipe,
      faux_depart: this.faux_depart || t.t1 < this.go,
    };
    this._suivant(maintenant);
    return true;
  }
}

/** La tentative telle qu'elle était à `instant` (ralenti / pas à pas). */
export function tronquer(t, instant) {
  const c = t.copie({ entrees: t.entrees.filter((e) => e.t <= instant), t_fin: null, analyse: null });
  if (c.t1_relache !== null && c.t1_relache > instant) c.t1_relache = null;
  if (c.t2 !== null && c.t2 > instant) {
    c.t2 = c.t2_relache = null;
    c.x2 = c.y2 = 0;
    c.type = EN_COURS;
  } else if (c.t2_relache !== null && c.t2_relache > instant) {
    c.t2_relache = null;
  }
  return c;
}

/** Lecture ralentie et pas à pas d'une tentative terminée. */
export class Ralenti {
  constructor(t, vitesse) {
    this.tentative = t;
    this.vitesse = vitesse;
    this.debut = t.t1 - 0.3;
    this.fin = t.t_fin !== null ? t.t_fin : t.entrees.length ? t.entrees[t.entrees.length - 1].t : t.t1;
    this.instant = this.debut;
    this.lecture = true;
    this._reel = null;
  }

  avancer(maintenant) {
    if (this.lecture) {
      if (this._reel !== null) {
        this.instant = Math.min(this.fin, this.instant + (maintenant - this._reel) * this.vitesse);
        if (this.instant >= this.fin) this.lecture = false;
      }
      this._reel = maintenant;
    } else {
      this._reel = null;
    }
  }

  basculer() {
    if (!this.lecture && this.instant >= this.fin) this.instant = this.debut;
    this.lecture = !this.lecture;
  }

  pas(sens) {
    this.lecture = false;
    const temps = [...new Set(this.tentative.entrees.filter((e) => this.debut <= e.t && e.t <= this.fin).map((e) => e.t))].sort((a, b) => a - b);
    if (sens > 0) {
      const x = temps.find((v) => v > this.instant + 1e-9);
      this.instant = x !== undefined ? x : this.fin;
    } else {
      const x = [...temps].reverse().find((v) => v < this.instant - 1e-9);
      this.instant = x !== undefined ? x : this.debut;
    }
  }

  vue() {
    return tronquer(this.tentative, this.instant);
  }

  position() {
    let dernier = null;
    for (const e of this.tentative.entrees) {
      if (e.t > this.instant) break;
      dernier = e;
    }
    return dernier;
  }
}

export function progressionObjectif(serieActuelle, objectif) {
  if (objectif <= 0) return 0;
  if (serieActuelle && serieActuelle % objectif === 0) return objectif;
  return serieActuelle % objectif;
}
