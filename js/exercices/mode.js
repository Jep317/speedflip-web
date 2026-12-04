// Aiguillage des entrées de l'onglet Exercices : écran de CHOIX (cartes) ou EXERCICE en cours.
// Saut ne valide QUE sur l'écran de choix ; dans un exercice, ce n'est qu'une entrée analysée.

import * as catalogue from "./catalogue.js";
import { Sons } from "./son.js";
import { StatsExercices, cleStats } from "./stats.js";
import { tr, trf } from "../langue.js";

export const COLONNES = 2;
const DUREE_ANNONCE_S = 9.0;
const DUREE_ANNONCE_OFF_S = 4.0;

const TITRE_AVANCE = "Mode avancé activé";
const EXPLICATION_AVANCE = "Plus besoin de marquer un arrêt du stick sur la diagonale : le flip est bon s'il part dans la zone verte (11 h ou 1 h), même si le stick bouge encore. C'est le geste réel du speedflip, d'un seul mouvement. Stats séparées du mode normal.";
const EXPLICATION_NORMAL = "Retour au mode normal : le stick doit de nouveau être posé (arrêt) sur la diagonale avant le flip.";

export function aideBascule(conf) {
  const b = conf.exercices.bouton_mode_avance;
  return (b === 3 ? tr("bouton Y de la manette, ") : b >= 0 ? trf("bouton {b} de la manette, ", { b }) : "") + tr("touche [Y] ou clic sur « Mode avancé »");
}

export class ModeExercices {
  constructor(conf) {
    this.conf = conf;
    this.stats = new StatsExercices();
    this.sons = new Sons(conf);
    this.courant = null;
    this.selection = 0;
    this.attente_relache = false;
    this._saut_prec = false;
    this._retour_prec = false;
    this.demande_onglet_suivant = false;
    this._chapeau_prec = [0, 0];
    this._stick_arme = false;
    this.rects_cartes = [];
    this.rect_retour = null;
    this.fournir_meilleure = () => null;
    this.avance = Boolean(this.stats.reglage("mode_avance", false));
    this._avance_prec = false;
    this.annonce = null;
    this.rect_avance = null;
  }

  cleStats(cle) {
    return cleStats(cle, this.avance);
  }

  basculerAvance(maintenant = performance.now() / 1000) {
    this.avance = !this.avance;
    this.stats.definirReglage("mode_avance", this.avance);
    if (this.courant !== null) this.courant.definirAvance(this.avance);
    if (this.avance) {
      let texte = tr(EXPLICATION_AVANCE);
      if (this.courant !== null) texte += " " + this.courant.explicationAvance();
      texte += " " + trf("Pour revenir au mode normal : {comment}.", { comment: aideBascule(this.conf) });
      this.annonce = [tr(TITRE_AVANCE), texte, maintenant + DUREE_ANNONCE_S];
    } else {
      this.annonce = [tr("Mode avancé désactivé"), tr(EXPLICATION_NORMAL), maintenant + DUREE_ANNONCE_OFF_S];
    }
  }

  annonceVisible(maintenant) {
    if (this.annonce !== null && maintenant > this.annonce[2]) this.annonce = null;
    return this.annonce;
  }

  entrer(sautTenu, retourTenu = false) {
    this._saut_prec = sautTenu;
    this._retour_prec = retourTenu;
    this._avance_prec = true;
    if (this.courant !== null && sautTenu) this.attente_relache = true;
  }

  traiter(ech, e) {
    const ex = this.conf.exercices;
    const b = ex.bouton_retour;
    const retour = b >= 0 && b < ech.boutons.length && Boolean(ech.boutons[b]);
    const frontRetour = retour && !this._retour_prec;
    this._retour_prec = retour;
    const h = ex.chapeau_navigation;
    const chapeau = h >= 0 && h < ech.chapeaux.length ? ech.chapeaux[h] : [0, 0];
    const nul = chapeau[0] === 0 && chapeau[1] === 0;
    const memePrec = chapeau[0] === this._chapeau_prec[0] && chapeau[1] === this._chapeau_prec[1];
    const frontChapeau = !nul && !memePrec ? chapeau : null;
    this._chapeau_prec = [...chapeau];
    const ba = ex.bouton_mode_avance;
    const boutonAvance = ba >= 0 && ba < ech.boutons.length && Boolean(ech.boutons[ba]);
    if (boutonAvance && !this._avance_prec) this.basculerAvance();
    this._avance_prec = boutonAvance;

    const saut = Boolean(e !== null && e.saut);
    const frontSaut = saut && !this._saut_prec;
    this._saut_prec = saut;

    if (this.courant === null) {
      if (frontRetour) this.demande_onglet_suivant = true;
      if (frontChapeau !== null) this.deplacer(frontChapeau[0], -frontChapeau[1]);
      this._navigationStick(e);
      if (frontSaut) this.ouvrir(this.selection, true);
      return;
    }

    if (frontRetour) {
      this.revenir();
      return;
    }
    if (frontChapeau !== null) this.courant.croix(...frontChapeau);
    if (e === null) return;
    if (this.attente_relache) {
      if (saut) return;
      this.attente_relache = false;
      this.courant._saut_prec = false;
    }
    this._noter(this.courant.traiter(e));
  }

  _navigationStick(e) {
    const ex = this.conf.exercices;
    if (e === null || !ex.navigation_stick) return;
    const amp = Math.hypot(e.x, e.y);
    if (amp < 0.4) this._stick_arme = true;
    else if (this._stick_arme && amp >= ex.seuil_navigation_stick) {
      this._stick_arme = false;
      if (Math.abs(e.x) >= Math.abs(e.y)) this.deplacer(e.x > 0 ? 1 : -1, 0);
      else this.deplacer(0, e.y > 0 ? -1 : 1);
    }
  }

  avancer(t) {
    if (this.courant !== null && !this.attente_relache) this._noter(this.courant.avancer(t));
  }

  tic(maintenant) {
    if (this.courant !== null) {
      this.courant.tic(maintenant);
      this._jouerSons();
    }
  }

  _jouerSons() {
    const ex = this.courant;
    for (const nom of ex.sons_a_jouer) this.sons.jouer(nom);
    ex.sons_a_jouer.length = 0;
  }

  _noter(r) {
    const ex = this.courant;
    this._jouerSons();
    if (r === null || r === undefined) return;
    ex.noter(r);
    if (r.reussi === null) return;
    this.sons.jouer(r.reussi ? "reussi" : "rate");
    if (ex.enregistre) this.stats.noter(this.cleStats(ex.cle), r.reussi, ex.serie, ex.niveau, r.score);
  }

  deplacer(dx, dy) {
    const n = catalogue.EXERCICES.length;
    let lig = Math.floor(this.selection / COLONNES), col = this.selection % COLONNES;
    col = Math.max(0, Math.min(COLONNES - 1, col + dx));
    lig = Math.max(0, Math.min(Math.floor((n - 1) / COLONNES), lig + dy));
    this.selection = Math.min(n - 1, lig * COLONNES + col);
  }

  ouvrir(index, sautTenu) {
    this.selection = index;
    const cle = catalogue.EXERCICES[index][0];
    this.courant = catalogue.creer(cle, this.conf);
    this.courant.fournir_meilleure = this.fournir_meilleure;
    this.courant.definirAvance(this.avance);
    this.attente_relache = sautTenu;
  }

  revenir() {
    this.courant = null;
    this._stick_arme = false;
  }

  touche(key, sautTenu = false) {
    if (key === "y") {
      this.basculerAvance();
      return true;
    }
    if (this.courant === null) {
      const chiffres = ["1", "2", "3", "4"].slice(0, catalogue.EXERCICES.length);
      if (chiffres.includes(key)) {
        this.ouvrir(chiffres.indexOf(key), sautTenu);
        return true;
      }
      const fleches = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };
      if (key in fleches) {
        this.deplacer(...fleches[key]);
        return true;
      }
      if (key === "enter") {
        this.ouvrir(this.selection, sautTenu);
        return true;
      }
      return false;
    }
    if (key === "backspace") {
      this.revenir();
      return true;
    }
    return this.courant.touche(key);
  }

  clic(pos, sautTenu = false) {
    if (this.rect_avance !== null && this.rect_avance.collidepoint(pos)) {
      this.basculerAvance();
      return;
    }
    if (this.courant === null) {
      for (let i = 0; i < this.rects_cartes.length; i++) {
        if (this.rects_cartes[i].collidepoint(pos)) {
          this.ouvrir(i, sautTenu);
          return;
        }
      }
    } else if (this.rect_retour !== null && this.rect_retour.collidepoint(pos)) {
      this.revenir();
    } else {
      this.courant.clic(pos);
    }
  }
}
