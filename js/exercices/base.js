// Cadre commun à tous les exercices.
// Un exercice reçoit les entrées manette (`traiter`) et l'heure (`avancer`). Quand un essai
// se termine, il renvoie un `Retour`. Le bouton Saut n'est ici QU'une entrée analysée.

import * as geo from "../geometrie.js";
import { BON, INFO, MAUVAIS, niveauAngle } from "../analyse.js";
import { fx, sx } from "../outils.js";
import { tr, trf, trn } from "../langue.js";

export class Retour {
  constructor(texte, reussi = null, niveau = INFO, { score = null, details = "" } = {}) {
    Object.assign(this, { texte, reussi, niveau, score, details });
  }
}

export class Exercice {
  constructor(conf) {
    this.conf = conf;
    this.cle = "";
    this.nom = "";
    this.phrase = "";
    this.disponible = true;
    this.enregistre = true;
    this.essais = 0;
    this.reussites = 0;
    this.serie = 0;
    this.meilleure_serie = 0;
    this.niveau = 1;
    this.nb_niveaux = 1;
    this.retour = null;
    this._saut_prec = false;
    this.sons_a_jouer = [];
    this.pour_monter = 0;
    this._serie_niveau = 0;
    this.avance = false;
    this.bandeau = false;
    this.hauteur_bandeau = 0.10;
    this.fournir_meilleure = () => null;
  }

  explicationAvance() {
    return tr("Le flip doit seulement partir dans la zone diagonale, sans arrêt du stick.");
  }

  niveauxUtiles() {
    return true;
  }

  definirAvance(actif) {
    if (actif === this.avance) return;
    this.avance = actif;
    this.essais = this.reussites = this.serie = 0;
    this._serie_niveau = 0;
    this.retour = null;
  }

  consigne() { return ""; }
  traiter(_e) { return null; }
  avancer(_t) { return null; }
  dessinerCercle() {}
  tic(_maintenant) {}
  dessinerBandeau() {}
  tentativeAffichee() { return null; }
  libelleNiveau() { return ""; }
  croix(_dx, _dy) {}
  touche(_key) { return false; }
  clic(_pos) { return false; }

  appuiSaut(e) {
    const front = e.saut && !this._saut_prec;
    this._saut_prec = e.saut;
    return front;
  }

  noter(r) {
    this.retour = r;
    if (r.reussi === null) return;
    this.essais += 1;
    if (r.reussi) {
      this.reussites += 1;
      this.serie += 1;
      this.meilleure_serie = Math.max(this.meilleure_serie, this.serie);
    } else {
      this.serie = 0;
    }
    if (this.pour_monter <= 0 || !this.niveauxUtiles()) return;
    if (!r.reussi) {
      this._serie_niveau = 0;
      return;
    }
    this._serie_niveau += 1;
    if (this._serie_niveau >= this.pour_monter && this.niveau < this.nb_niveaux) {
      this.niveau += 1;
      this._serie_niveau = 0;
      r.texte += " " + trf("Niveau {n} : {quoi}", { n: this.niveau, quoi: this.libelleNiveau() });
    }
  }

  texteProgression() {
    if (this.pour_monter <= 0 || this.niveau >= this.nb_niveaux || !this.niveauxUtiles()) return "";
    const reste = this.pour_monter - this._serie_niveau;
    return " " + trn(reste, "Niveau suivant : encore {n} réussite d'affilée.", "Niveau suivant : encore {n} réussites d'affilée.");
  }
}

/** Exercice pas encore fait : aperçu du cadre commun. */
export class Apercu extends Exercice {
  constructor(conf, cle, nom, phrase) {
    super(conf);
    Object.assign(this, { cle, nom, phrase, disponible: false, enregistre: false });
  }

  consigne() {
    return tr("Bientôt disponible. Aperçu du cadre : chaque appui sur Saut compte comme un essai, réussi si le stick est dans la zone diagonale idéale (vert).");
  }

  traiter(e) {
    if (!this.appuiSaut(e)) return null;
    const jeu = this.conf.jeu;
    const ang = geo.angleDeg(e.x, e.y);
    if (!geo.depasseZoneMorteDodge(e.x, e.y, jeu.zone_morte_dodge, jeu.forme_zone_morte_dodge)) {
      return new Retour(trf("Appui stick au centre (amplitude {a}) : ce serait un double saut", { a: fx(geo.amplitude(e.x, e.y), 2) }), false, MAUVAIS);
    }
    const pos = { a: sx(ang), h: geo.angleVersHorloge(ang) };
    if (niveauAngle(ang, this.conf) === BON) return new Retour(trf("Appui à {a}° ({h}) : dans la zone idéale", pos), true, BON);
    return new Retour(trf("Appui à {a}° ({h}) : hors de la zone idéale", pos), false, MAUVAIS);
  }
}
