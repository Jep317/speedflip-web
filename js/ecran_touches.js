// Écran d'assignation des touches : « appuie sur ta touche Saut », etc.
// Toute action sauf Saut peut être passée (« Je n'ai pas cette touche »).

import * as tch from "./touches.js";
import { tr, trf } from "./langue.js";
import { FOND, LIGNE, ORANGE, PANNEAU, TEXTE, TEXTE_DOUX, VERT, Rect, draw, texte } from "./theme.js";

const OBLIGATOIRES = new Set(["saut"]);
const CONSEILS = {
  accelerer: "Gâchette acceptée.",
  air_roll: "Beaucoup de joueurs n'en ont pas : c'est normal, passe cette étape.",
  air_roll_gauche: "Si tu n'as qu'un seul air roll (ou aucun), passe cette étape.",
  air_roll_droite: "Si tu n'as qu'un seul air roll (ou aucun), passe cette étape.",
};

export class EcranAssignation {
  constructor(conf, repos, actuelle) {
    this.axes_exclus = [conf.manette.axe_x, conf.manette.axe_y];
    this.repos = repos;
    this.resultat = { ...(actuelle || {}) };
    this.etape = 0;
    this.attente_relache = true;
    this.termine = false;
    this.annule = false;
    this._boutons = {};
    this.message = "";
  }

  get action_courante() {
    return this.etape < tch.ACTIONS.length ? tch.ACTIONS[this.etape] : null;
  }

  traiter(ech) {
    if (this.termine) return;
    if (this.repos === null) {
      // 1er échantillon de la manette : Chrome ne la montre qu'au 1er appui. Cet appui compte
      // directement (ex. A = Saut) : le repos est le même échantillon, tout relâché.
      this.repos = tch.sansAppui(ech);
      this.attente_relache = false;
    }
    this.repos = tch.actualiserRepos(this.repos, ech);
    const liaison = tch.detecterAppui(this.repos, ech, this.axes_exclus);
    if (this.attente_relache) {
      if (liaison === null) this.attente_relache = false;
      return;
    }
    if (liaison !== null) {
      this.resultat[this.action_courante[0]] = liaison;
      this._suivant();
    }
  }

  /** Tout est déjà relâché ? (la page ne reçoit que les changements : sans mouvement,
   * aucun nouvel échantillon n'arrive pour lever l'attente). */
  verifierRelache(ech) {
    if (this.repos !== null && ech !== null) this.repos = tch.actualiserRepos(this.repos, ech);
    if (this.attente_relache && this.repos !== null && ech !== null && tch.detecterAppui(this.repos, ech, this.axes_exclus) === null) {
      this.attente_relache = false;
    }
  }

  peutPasser() {
    const a = this.action_courante;
    return a !== null && !OBLIGATOIRES.has(a[0]);
  }

  passer() {
    if (!this.action_courante) return;
    if (!this.peutPasser()) {
      this.message = trf("{action} est obligatoire : appuie sur ta touche.", { action: tr(this.action_courante[1]) });
      return;
    }
    this.resultat[this.action_courante[0]] = null;
    this._suivant();
  }

  precedent() {
    if (this.etape > 0) {
      this.etape -= 1;
      this.attente_relache = true;
      this.message = "";
    }
  }

  touche(key) {
    if (key === "escape") this.annule = true;
    else if (key === " ") this.passer();
    else if (key === "backspace") this.precedent();
  }

  clic(pos) {
    for (const [nom, r] of Object.entries(this._boutons)) {
      if (r.collidepoint(pos)) {
        ({ passer: () => this.passer(), precedent: () => this.precedent(), annuler: () => { this.annule = true; } })[nom]();
        return;
      }
    }
  }

  _suivant() {
    this.message = "";
    this.etape += 1;
    this.attente_relache = true;
    if (this.etape >= tch.ACTIONS.length) this.termine = true;
  }

  dessiner(ctx, polices, l, h, souris) {
    const rect = new Rect(12, 12, l - 24, h - 24);
    draw.rect(ctx, PANNEAU, rect, 0, 12);
    const x = rect.left + 40;
    let y = rect.top + 30;
    texte(ctx, polices.get(Math.max(22, Math.floor(h / 22)), true), tr("Assignation des touches"), TEXTE, [x, y]);
    y += polices.get(Math.max(22, Math.floor(h / 22))).get_linesize() + 10;

    const action = this.action_courante;
    const pGrand = polices.get(Math.max(30, Math.floor(h / 12)), true);
    if (action) {
      texte(ctx, polices.get(Math.max(16, Math.floor(h / 34))), tr("Appuie sur ta touche :"), TEXTE_DOUX, [x, y]);
      y += polices.get(Math.max(16, Math.floor(h / 34))).get_linesize();
      texte(ctx, pGrand, tr(action[1]), ORANGE, [x, y]);
      y += pGrand.get_linesize();
      const pInfo = polices.get(Math.max(14, Math.floor(h / 40)));
      if (this.repos === null) texte(ctx, pInfo, tr("… branche la manette et appuie directement sur ta touche : elle sera détectée du même coup."), TEXTE_DOUX, [x, y]);
      else if (this.attente_relache) texte(ctx, pInfo, tr("… relâche d'abord toutes les touches."), TEXTE_DOUX, [x, y]);
      y += pInfo.get_linesize();
      const conseil = this.message || tr(CONSEILS[action[0]] || "");
      if (conseil) texte(ctx, pInfo, conseil, this.message ? ORANGE : TEXTE, [x, y]);
      y += pInfo.get_linesize() + 14;
      y = this._dessinerBoutons(ctx, polices, x, y, h, souris);
    }
    y += 30;

    const p = polices.get(Math.max(15, Math.floor(h / 36)));
    tch.ACTIONS.forEach(([cle, lib], i) => {
      const coul = i === this.etape ? ORANGE : i < this.etape ? VERT : TEXTE_DOUX;
      texte(ctx, p, tr(lib), coul, [x, y]);
      let val;
      if (i < this.etape || cle in this.resultat) {
        val = this.resultat[cle] ? tch.decrire(this.resultat[cle]) : tr("pas de touche");
      } else {
        val = "—";
      }
      texte(ctx, p, val, i < this.etape ? TEXTE : TEXTE_DOUX, [x + 320, y]);
      y += p.get_linesize() + 4;
    });
    draw.line(ctx, LIGNE, [x, y + 8], [rect.right - 40, y + 8], 1);
    y += 24;
    const aide = tr("Au clavier : [Espace] je n'ai pas cette touche  ·  [Retour arrière] étape précédente  ·  [Échap] annuler.  Refaire plus tard : [C].");
    texte(ctx, polices.get(Math.max(13, Math.floor(h / 46))), aide, TEXTE_DOUX, [x, y]);
  }

  _dessinerBoutons(ctx, polices, x, y, h, souris) {
    const p = polices.get(Math.max(15, Math.floor(h / 38)), true);
    const boutons = [];
    if (this.peutPasser()) boutons.push(["passer", tr("Je n'ai pas cette touche"), ORANGE]);
    if (this.etape > 0) boutons.push(["precedent", tr("← Étape précédente"), TEXTE_DOUX]);
    boutons.push(["annuler", tr("Annuler"), TEXTE_DOUX]);
    this._boutons = {};
    for (const [nom, lib, coul] of boutons) {
      const [w, hb] = p.size(lib);
      const r = new Rect(x, y, w + 36, hb + 18);
      const survol = r.collidepoint(souris);
      draw.rect(ctx, survol ? LIGNE : FOND, r, 0, 8);
      draw.rect(ctx, coul, r, 2, 8);
      texte(ctx, p, lib, nom === "passer" ? coul : TEXTE, r.center, "center");
      this._boutons[nom] = r;
      x = r.right + 14;
    }
    return y + (p.get_linesize() + 18);
  }
}
