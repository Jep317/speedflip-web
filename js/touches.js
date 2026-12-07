// Assignation des touches (Saut, Boost, Air roll…) et conversion en entrées.
//
// Une liaison décrit comment lire une action sur la manette :
//   {"type": "bouton",  "index": 0}
//   {"type": "axe",     "index": 5, "seuil": 0.0, "sens": 1}    // axe analogique
//   {"type": "chapeau", "index": 0, "valeur": [0, 1]}           // croix directionnelle
//   null                                                         // action non assignée
//
// Gâchettes : la Gamepad API (manettes « standard ») les donne comme des boutons
// (6 = LT, 7 = RT) : elles s'assignent comme des boutons.
// Sauvegardé dans le navigateur (localStorage), écrit par l'écran d'assignation.

import * as geo from "./geometrie.js";
import { tr, trf } from "./langue.js";

const CLE_TOUCHES = "speedflip_touches";

// Ordre de l'écran d'assignation : [clé, libellé affiché]
export const ACTIONS = [
  ["saut", "Saut"],
  ["boost", "Boost"],
  ["accelerer", "Accélérer"],
  ["air_roll", "Air roll libre (pas le drift)"],
  ["air_roll_gauche", "Air roll gauche"],
  ["air_roll_droite", "Air roll droite"],
];

// Défauts Xbox (Gamepad API standard) : Saut = A (0), Boost = B (1), Accélérer = RT (7),
// Air roll / Powerslide = X (2), LB (4), RB (5)
export const TOUCHES_PAR_DEFAUT = {
  saut: { type: "bouton", index: 0 },
  boost: { type: "bouton", index: 1 },
  accelerer: { type: "bouton", index: 7 },
  air_roll: { type: "bouton", index: 2 },
  air_roll_gauche: { type: "bouton", index: 4 },
  air_roll_droite: { type: "bouton", index: 5 },
};

// Écart minimal d'un axe par rapport à son repos pour compter comme un appui
export const SEUIL_DETECTION_AXE = 0.6;

/** État utile de la manette à un instant donné (convention : y > 0 = avant). */
export class Entree {
  constructor(t, x, y, saut, boost, roll, roll_g, roll_d, accel = false) {
    this.t = t;
    this.x = x;
    this.y = y;
    this.saut = saut;
    this.boost = boost;
    this.roll = roll;
    this.roll_g = roll_g;
    this.roll_d = roll_d;
    this.accel = accel;
  }

  get air_roll() {
    return this.roll || this.roll_g || this.roll_d;
  }
}

/** Assignation enregistrée, ou null si l'écran d'assignation n'a jamais été fait. */
export function charger() {
  let donnees;
  try {
    donnees = JSON.parse(localStorage.getItem(CLE_TOUCHES));
  } catch {
    return null;
  }
  if (!donnees || typeof donnees !== "object") return null;
  const res = {};
  for (const [cle] of ACTIONS) res[cle] = donnees[cle] ?? null;
  return res;
}

export function sauver(assignation, nomManette = "") {
  try {
    localStorage.setItem(CLE_TOUCHES, JSON.stringify({ ...assignation, _manette: nomManette }));
  } catch {
    /* stockage plein ou interdit : l'assignation reste pour cette visite */
  }
}

function egaux(a, b) {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

export function estAppuye(liaison, axes, boutons, chapeaux) {
  if (!liaison) return false;
  const i = liaison.index;
  if (liaison.type === "bouton") return i < boutons.length && Boolean(boutons[i]);
  if (liaison.type === "axe") return i < axes.length && (axes[i] - liaison.seuil) * liaison.sens > 0;
  if (liaison.type === "chapeau") return i < chapeaux.length && egaux(chapeaux[i], liaison.valeur);
  return false;
}

/** Échantillon brut -> Entree. null si les axes du stick manquent. */
export function versEntree(ech, assignation, conf) {
  const m = conf.manette;
  if (ech.axes.length <= Math.max(m.axe_x, m.axe_y)) return null;
  const [x, y] = geo.stickDepuisManette(ech.axes[m.axe_x], ech.axes[m.axe_y], m.inverser_y);
  const app = (cle) => estAppuye(assignation[cle], ech.axes, ech.boutons, ech.chapeaux);
  return new Entree(ech.t, x, y, app("saut"), app("boost"), app("air_roll"),
    app("air_roll_gauche"), app("air_roll_droite"), app("accelerer"));
}

/** Pour l'écran d'assignation : quelle commande vient d'être actionnée ?
 *
 * `repos` est l'échantillon pris quand tout était relâché. On regarde, dans
 * l'ordre : boutons nouvellement appuyés, croix, puis axes qui se sont éloignés
 * de leur position de repos. Les axes du stick sont exclus. */
export function detecterAppui(repos, courant, axesExclus = []) {
  for (let i = 0; i < courant.boutons.length; i++) {
    if (courant.boutons[i] && !(i < repos.boutons.length && repos.boutons[i])) return { type: "bouton", index: i };
  }
  for (let i = 0; i < courant.chapeaux.length; i++) {
    const h = courant.chapeaux[i];
    if (!(h[0] === 0 && h[1] === 0) && (i >= repos.chapeaux.length || !egaux(h, repos.chapeaux[i]))) {
      return { type: "chapeau", index: i, valeur: [...h] };
    }
  }
  for (let i = 0; i < courant.axes.length; i++) {
    if (axesExclus.includes(i) || i >= repos.axes.length) continue;
    const v = courant.axes[i];
    const r = repos.axes[i];
    if (Math.abs(v - r) >= SEUIL_DETECTION_AXE) {
      const sens = v > r ? 1 : -1;
      // seuil à mi-chemin entre le repos et l'appui franc (r ± 0,6)
      return { type: "axe", index: i, seuil: Math.round((r + (sens * SEUIL_DETECTION_AXE) / 2) * 1000) / 1000, sens };
    }
  }
  return null;
}

/** Échantillon « tout relâché » : mêmes axes, aucun bouton, croix au centre. */
export function sansAppui(ech) {
  return { ...ech, boutons: ech.boutons.map(() => 0), chapeaux: ech.chapeaux.map(() => [0, 0]) };
}

/** Repos mis à jour : un bouton (ou une croix) tenu au moment où le repos a été pris et
 * relâché depuis redevient « au repos », sinon son prochain appui ne serait jamais vu.
 * Cas typique : Chrome ne montre la manette qu'au 1er appui (souvent A), ou l'appui A qui
 * a fermé l'écran précédent. Les axes (gâchettes) gardent leur position de repos. */
export function actualiserRepos(repos, courant) {
  let res = repos;
  repos.boutons.forEach((b, i) => {
    if (b && i < courant.boutons.length && !courant.boutons[i]) {
      if (res === repos) res = { ...repos, boutons: [...repos.boutons] };
      res.boutons[i] = 0;
    }
  });
  repos.chapeaux.forEach((h, i) => {
    if (!(h[0] === 0 && h[1] === 0) && i < courant.chapeaux.length && courant.chapeaux[i][0] === 0 && courant.chapeaux[i][1] === 0) {
      if (res === repos || res.chapeaux === repos.chapeaux) res = { ...res, chapeaux: repos.chapeaux.map((c) => [...c]) };
      res.chapeaux[i] = [0, 0];
    }
  });
  return res;
}

export function decrire(liaison) {
  if (!liaison) return tr("aucune");
  if (liaison.type === "bouton") return trf("bouton {i}", { i: liaison.index });
  if (liaison.type === "axe") return trf("gâchette (axe {i})", { i: liaison.index });
  return trf("croix {v}", { v: `[${liaison.valeur.join(", ")}]` });
}
