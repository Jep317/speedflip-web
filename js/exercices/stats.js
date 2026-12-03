// Stats des exercices, séparées de celles de la Session (gardées dans le navigateur).

import { isoLocal } from "../outils.js";

const CLE = "speedflip_exercices";
const CLE_REGLAGES = "_reglages";

export function cleStats(cle, avance) {
  return avance ? `${cle}_avance` : cle;
}

function vide() {
  return { essais: 0, reussites: 0, meilleure_serie: 0, meilleur_score: null, niveau_max: 0, derniere_fois: null };
}

export class StatsExercices {
  constructor() {
    this.donnees = this._lire();
  }

  _lire() {
    try {
      const d = JSON.parse(localStorage.getItem(CLE));
      return d && typeof d === "object" ? d : {};
    } catch {
      return {};
    }
  }

  de(cle) {
    return { ...vide(), ...(this.donnees[cle] || {}) };
  }

  noter(cle, reussi, serie, niveau, score = null) {
    // Relire avant d'écrire : un autre onglet a pu noter des essais entre-temps.
    Object.assign(this.donnees, this._lire());
    const d = this.de(cle);
    d.essais += 1;
    d.reussites += reussi ? 1 : 0;
    d.meilleure_serie = Math.max(d.meilleure_serie, serie);
    d.niveau_max = Math.max(d.niveau_max, niveau);
    if (score !== null && score !== undefined) d.meilleur_score = d.meilleur_score === null ? score : Math.max(d.meilleur_score, score);
    d.derniere_fois = isoLocal(new Date());
    this.donnees[cle] = d;
    this.sauver();
  }

  reglage(nom, defaut = null) {
    return this.donnees[CLE_REGLAGES]?.[nom] ?? defaut;
  }

  definirReglage(nom, valeur) {
    Object.assign(this.donnees, this._lire());
    this.donnees[CLE_REGLAGES] = { ...(this.donnees[CLE_REGLAGES] || {}), [nom]: valeur };
    this.sauver();
  }

  sauver() {
    try {
      localStorage.setItem(CLE, JSON.stringify(this.donnees));
    } catch {
      /* stockage plein ou interdit */
    }
  }
}
