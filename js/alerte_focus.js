// Manette « perdue » quand le jeu passe au premier plan (Chrome, Edge… sous Windows).
//
// Depuis Chrome 117, les navigateurs Chromium lisent les manettes Xbox sous Windows avec
// l'API Windows.Gaming.Input, qui ne transmet la manette qu'à la fenêtre active : dès que
// Rocket League a le focus, la page ne reçoit plus rien (l'ancienne lecture XInput, qui
// marchait en arrière-plan, a été retirée de Chromium). Aucune option de la page ne peut
// le contourner. Firefox lit encore la manette par XInput, sans condition de focus, et
// l'appli Windows (pygame) aussi.
//
// Ce module ne fait que le constater et le dire : quand la page n'a plus le focus depuis
// `[manette] alerte_focus_s` secondes sans recevoir de changement de la manette, un encadré
// explique la limite et propose l'appli Windows ou Firefox. Si la manette continue d'envoyer
// des changements hors focus (autre navigateur, autre manette), l'alerte ne revient plus.

// Changements reçus hors focus au-delà desquels on considère que la manette passe bien
// (un seul changement peut venir de la remise à zéro de l'état au moment où le focus part).
const CHANGEMENTS_PREUVE = 20;
// Après le retour sur la page, l'encadré reste le temps de le lire (ou jusqu'à « Fermer »).
const RESTE_APRES_RETOUR_MS = 20000;

/** Navigateur Chromium (Chrome, Edge, Opera, Brave…) sous Windows ? */
export function estChromiumWindows(nav = typeof navigator !== "undefined" ? navigator : null) {
  if (!nav) return false;
  const ua = nav.userAgent || "";
  const donnees = nav.userAgentData;
  const windows = donnees?.platform ? donnees.platform === "Windows" : /Windows/.test(ua);
  const chromium = donnees?.brands
    ? donnees.brands.some((b) => b.brand === "Chromium")
    : /Chrome\//.test(ua) && !/Firefox\//.test(ua);
  return windows && chromium;
}

/** Nom du navigateur pour le message (« Edge » ou « Chrome »). */
export function nomNavigateur(nav = typeof navigator !== "undefined" ? navigator : null) {
  const ua = nav?.userAgent || "";
  const marques = nav?.userAgentData?.brands || [];
  if (/Edg\//.test(ua) || marques.some((b) => /Edge/.test(b.brand))) return "Edge";
  if (/OPR\//.test(ua) || marques.some((b) => /Opera/.test(b.brand))) return "Opera";
  return "Chrome";
}

export class AlerteFocus {
  constructor(concerne = estChromiumWindows()) {
    this.concerne = concerne;
    this.fonctionne_hors_focus = false;  // changements reçus hors focus : pas de limite ici
    this.manette_vue = false;
    this.fermee = false;                 // « Fermer » : plus d'encadré jusqu'à la prochaine perte du focus
    this._perte = null;                  // heure (ms) de la perte du focus
    this._nb_au_depart = 0;
    this._affichee_depuis = null;
    this._retour = null;                 // heure du retour sur la page après un encadré
  }

  /**
   * À appeler à chaque image. Renvoie "bloquee" (le jeu a le focus et rien n'arrive),
   * "apres" (retour sur la page, l'encadré reste un moment) ou null.
   */
  maj(maintenantMs, { aLeFocus, connectee, nbChangements, delaiS }) {
    if (connectee) this.manette_vue = true;
    if (aLeFocus) {
      if (this._perte !== null) {
        if (this._affichee_depuis !== null && !this.fermee) this._retour = maintenantMs;
        this._perte = null;
        this._affichee_depuis = null;
      }
      if (this._retour !== null && !this.fermee && maintenantMs - this._retour < RESTE_APRES_RETOUR_MS) return "apres";
      this._retour = null;
      return null;
    }
    if (this._perte === null) {
      this._perte = maintenantMs;
      this._nb_au_depart = nbChangements;
      this._retour = null;
      this.fermee = false;
    }
    if (nbChangements - this._nb_au_depart >= CHANGEMENTS_PREUVE) this.fonctionne_hors_focus = true;
    if (!this.concerne || this.fonctionne_hors_focus || !this.manette_vue) return null;
    if (!(delaiS > 0) || this.fermee) return null;
    if (maintenantMs - this._perte < delaiS * 1000) return null;
    if (this._affichee_depuis === null) this._affichee_depuis = maintenantMs;
    return "bloquee";
  }

  fermer() {
    this.fermee = true;
    this._retour = null;
  }
}
