// Écran de choix de la langue (français / anglais), à la 1re visite (tant qu'aucun choix n'est
// gardé dans le navigateur) et avec [L].
// Port de speedflip/ecran_langue.py.
//
// Choix : clic sur une carte, ←/→ (ou [1] / [2], [F] / [E]) puis [Entrée], ou à la manette :
// stick gauche vers la gauche / la droite, puis A (bouton 0) ou la touche Saut.
// Le dernier choix est présélectionné : un seul appui suffit pour continuer.

import * as langue from "./langue.js";
import { FOND, JAUNE, LIGNE, PANNEAU, TEXTE, TEXTE_DOUX, Rect, draw, texte } from "./theme.js";

const SEUIL_STICK = 0.7;     // un coup franc du stick = changer de carte
const RETOUR_CENTRE = 0.3;   // le stick doit revenir vers le centre avant le coup suivant

export class EcranLangue {
  /** `repos` : dernier échantillon de la manette (boutons déjà tenus : pas un appui), ou null. */
  constructor(conf, assignation = null, actuelle = null, repos = null) {
    const codes = langue.LANGUES.map(([c]) => c);
    this.index = Math.max(0, codes.indexOf(actuelle));
    this.axe_x = conf.manette.axe_x;
    const saut = (assignation || {}).saut || {};
    // A (bouton 0) valide toujours ; la touche Saut aussi si c'est un autre bouton
    this.boutons_valider = new Set([0]);
    if (saut.type === "bouton") this.boutons_valider.add(saut.index);
    this.termine = false;
    this._stick_arme = true;
    this._boutons_prec = new Set();   // boutons tenus en arrivant : pas un appui
    if (repos) repos.boutons.forEach((b, i) => { if (b) this._boutons_prec.add(i); });
    this._cartes = [];
  }

  get choix() {
    return langue.LANGUES[this.index][0];
  }

  valider() {
    langue.definir(this.choix);
    langue.sauverChoix(this.choix);
    this.termine = true;
  }

  _aller(sens) {
    this.index = Math.max(0, Math.min(langue.LANGUES.length - 1, this.index + sens));
  }

  // --- entrées ---------------------------------------------------------------------
  traiter(ech) {
    if (this.termine || !ech) return;
    const tenus = new Set();
    ech.boutons.forEach((b, i) => { if (b) tenus.add(i); });
    for (const b of tenus) {
      if (!this._boutons_prec.has(b) && this.boutons_valider.has(b)) {
        this.valider();
        break;
      }
    }
    this._boutons_prec = tenus;
    const x = this.axe_x >= 0 && this.axe_x < ech.axes.length ? ech.axes[this.axe_x] : 0;
    if (Math.abs(x) < RETOUR_CENTRE) this._stick_arme = true;
    else if (Math.abs(x) >= SEUIL_STICK && this._stick_arme) {
      this._stick_arme = false;
      this._aller(x < 0 ? -1 : 1);
    }
  }

  /** Touche normalisée (minuscules : "arrowleft", "enter", " "…). */
  touche(key) {
    if (key === "arrowleft" || key === "arrowup") this._aller(-1);
    else if (key === "arrowright" || key === "arrowdown" || key === "tab") this._aller(1);
    else if (key === "1" || key === "f") {
      this.index = 0;
      this.valider();
    } else if (key === "2" || key === "e") {
      this.index = 1;
      this.valider();
    } else if (key === "enter" || key === " " || key === "escape") this.valider();
  }

  clic(pos) {
    this._cartes.forEach((r, i) => {
      if (!this.termine && r.collidepoint(pos)) {
        this.index = i;
        this.valider();
      }
    });
  }

  // --- dessin ------------------------------------------------------------------------
  dessiner(ctx, polices, l, h, souris = [-1, -1]) {
    const rect = new Rect(12, 12, l - 24, h - 24);
    draw.rect(ctx, PANNEAU, rect, 0, 12);
    const pTitre = polices.get(Math.max(26, Math.floor(h / 18)), true);
    const pSous = polices.get(Math.max(15, Math.floor(h / 40)));
    let y = rect.top + Math.trunc(rect.height * 0.16);
    texte(ctx, pTitre, "Langue  ·  Language", TEXTE, [rect.centerx, y], "midtop");
    y += pTitre.get_linesize() + 6;
    texte(ctx, pSous, "Analyseur de speedflip  ·  Speedflip Analyzer", TEXTE_DOUX, [rect.centerx, y], "midtop");
    y += pSous.get_linesize() + Math.trunc(rect.height * 0.08);

    const n = langue.LANGUES.length;
    const larg = Math.min(360, Math.floor((rect.width - 120) / n));
    const haut = Math.max(110, Math.trunc(rect.height * 0.22));
    const ecart = 40;
    const x = rect.centerx - Math.floor((n * larg + (n - 1) * ecart) / 2);
    const pCarte = polices.get(Math.max(24, Math.floor(haut / 4)), true);
    const pCode = polices.get(Math.max(14, Math.floor(haut / 9)));
    this._cartes = [];
    langue.LANGUES.forEach(([code, nom], i) => {
      const r = new Rect(x + i * (larg + ecart), y, larg, haut);
      const actif = i === this.index;
      draw.rect(ctx, r.collidepoint(souris) ? LIGNE : FOND, r, 0, 14);
      draw.rect(ctx, actif ? JAUNE : LIGNE, r, actif ? 4 : 2, 14);
      texte(ctx, pCarte, nom, actif ? TEXTE : TEXTE_DOUX, [r.centerx, r.centery - 6], "center");
      texte(ctx, pCode, code.toUpperCase(), actif ? JAUNE : TEXTE_DOUX, [r.centerx, r.bottom - 12], "midbottom");
      this._cartes.push(r);
    });
    y += haut + Math.trunc(rect.height * 0.08);
    const pAide = polices.get(Math.max(14, Math.floor(h / 46)));
    for (const ligne of ["[←/→] ou stick : choisir  ·  [Entrée] ou A : valider  ·  clic sur une carte",
      "[←/→] or stick: choose  ·  [Enter] or A: confirm  ·  click a card",
      "Changer plus tard : [L]  ·  Change later: [L]"]) {
      texte(ctx, pAide, ligne, TEXTE_DOUX, [rect.centerx, y], "midtop");
      y += pAide.get_linesize() + 2;
    }
  }
}
