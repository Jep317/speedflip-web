// Aide de première visite : présentation plein écran (ecran_presentation.js), puis visite
// guidée des panneaux avec un projecteur (visite.js).
//
// - Interrupteur général : [aide] actif dans la configuration (Paramètres › Aide).
//   « Ne plus afficher l'aide » (présentation ou infobulle) l'écrit à false.
// - Ce qui a déjà été vu est gardé dans le navigateur (localStorage) : la présentation et la
//   visite ne s'affichent qu'une fois. Réactiver l'aide (ou « Revoir la présentation »)
//   remet ces marques à zéro.

import * as cfg from "./config.js";

const CLE = "speedflip_aide";

export function charger() {
  try {
    const e = { presentation_vue: false, visites: {}, ...JSON.parse(localStorage.getItem(CLE) || "{}") };
    if (e.visite_vue) e.visites = { tentative: true, ...e.visites };   // ancienne clé (une seule visite)
    delete e.visite_vue;
    return e;
  } catch {
    return { presentation_vue: false, visites: {} };
  }
}

export function sauver(etat) {
  try {
    localStorage.setItem(CLE, JSON.stringify(etat));
  } catch { /* stockage indisponible : l'aide reviendra à la prochaine visite */ }
}

export function active(conf) {
  return Boolean(conf.aide?.actif ?? true);
}

/** Écrit [aide] actif dans le texte de configuration (commentaires gardés) et dans `conf`. */
export function ecrireActif(conf, valeur) {
  const texte = cfg.definirValeur(cfg.texteUtilisateur() || cfg.CONFIG_PAR_DEFAUT, "aide", "actif", Boolean(valeur));
  cfg.sauverTexte(texte);
  conf.aide = { ...(conf.aide || {}), actif: Boolean(valeur) };
}
