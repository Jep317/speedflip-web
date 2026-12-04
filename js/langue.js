// Langue de l'interface : français (langue d'origine du code) ou anglais.
//
// Même principe que speedflip/langue.py de l'appli Windows : les textes sont écrits en
// français et passent par tr() (texte fixe) ou trf() (texte avec des valeurs déjà mises
// en forme). La traduction anglaise est dans traductions_en.js, copie de
// speedflip/traductions_en.json (mêmes clés pour les deux versions).
//
// Les valeurs « internes » (résultat probable, type de flip, côté…) restent en français
// dans les données et les sessions : on les traduit seulement à l'affichage.

import EN from "./traductions_en.js";

export const LANGUES = [["fr", "Français"], ["en", "English"]];
export const PAR_DEFAUT = "fr";
const CLE_STOCKAGE = "speedflip_langue";

let langue = PAR_DEFAUT;

export function definir(code) {
  langue = LANGUES.some(([c]) => c === code) ? code : PAR_DEFAUT;
  if (typeof document !== "undefined") document.documentElement.lang = langue;
}

export function actuelle() {
  return langue;
}

export function anglais() {
  return langue === "en";
}

/** Texte fixe dans la langue choisie (le français si la traduction manque). */
export function tr(texte) {
  if (langue === "fr" || !texte) return texte;
  return Object.prototype.hasOwnProperty.call(EN, texte) ? EN[texte] : texte;
}

/** Modèle avec des {nom} remplacés par les valeurs (déjà mises en forme). */
export function trf(modele, valeurs = {}) {
  let txt = tr(modele);
  for (const [nom, val] of Object.entries(valeurs)) txt = txt.split(`{${nom}}`).join(String(val));
  return txt;
}

/** Accord en nombre : en français le pluriel commence à 2, en anglais à 0 et 2. */
export function trn(n, singulier, pluriel, valeurs = {}) {
  const plur = langue === "en" ? n !== 1 : n > 1;
  return trf(plur ? pluriel : singulier, { n, ...valeurs });
}

// --- Choix mémorisé (dans le navigateur) -----------------------------------------
export function chargerChoix() {
  try {
    const code = localStorage.getItem(CLE_STOCKAGE);
    return LANGUES.some(([c]) => c === code) ? code : null;
  } catch {
    return null;
  }
}

export function sauverChoix(code) {
  try {
    localStorage.setItem(CLE_STOCKAGE, code);
  } catch {
    /* stockage indisponible : le choix vaut pour cette visite */
  }
}
