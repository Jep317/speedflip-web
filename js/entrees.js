// Lecture de la manette (Gamepad API), découplée de l'affichage.
//
// Le navigateur relève l'état de la manette de son côté (Chrome : jusqu'à 250 fois
// par seconde). Quatre minuteries de 4 ms, décalées d'1 ms, interrogent
// navigator.getGamepads() ~1000 fois par seconde : aucun relevé n'est raté, sans
// occuper le processeur. Chaque changement est horodaté par gamepad.timestamp
// (heure du relevé, même horloge que performance.now()).
//
// Lecture seule : rien n'est envoyé à la manette, rien ne touche au jeu.

const DUREE_TAMPON_S = 120;

export class InfoManette {
  constructor() {
    this.connectee = false;
    this.nom = "";
    this.nb_axes = 0;
    this.nb_boutons = 0;
    this.frequence_hz = 0;
    this.nb_changements = 0;
    this.processus_vivant = typeof navigator !== "undefined" && typeof navigator.getGamepads === "function";
  }
}

function chapeauxDepuis(g) {
  // Manette « standard » : croix = boutons 12 (haut), 13 (bas), 14 (gauche), 15 (droite).
  if (g.mapping !== "standard" || g.buttons.length < 16) return [];
  const b = (i) => (g.buttons[i]?.pressed ? 1 : 0);
  return [[b(15) - b(14), b(12) - b(13)]];
}

export class SourceManette {
  constructor() {
    this.info = new InfoManette();
    this._tampon = [];
    this._nouveaux = [];
    this._index = null;
    this._dernier = null;      // dernier échantillon (pour repérer les changements)
    this._nbLectures = 0;
    this._debutLectures = performance.now();
    if (!this.info.processus_vivant) return;
    window.addEventListener("gamepadconnected", (e) => {
      if (this._index === null) this._index = e.gamepad.index;
    });
    window.addEventListener("gamepaddisconnected", (e) => {
      if (e.gamepad.index === this._index) this._index = null;
    });
    for (let k = 0; k < 4; k++) setTimeout(() => setInterval(() => this._lire(), 4), k);
  }

  _manette() {
    const liste = navigator.getGamepads ? navigator.getGamepads() : [];
    if (this._index !== null && liste[this._index] && liste[this._index].connected) return liste[this._index];
    for (const g of liste) {
      if (g && g.connected) {
        this._index = g.index;
        return g;
      }
    }
    return null;
  }

  _lire() {
    this._nbLectures++;
    const maintenant = performance.now();
    if (maintenant - this._debutLectures >= 1000) {
      this.info.frequence_hz = (this._nbLectures * 1000) / (maintenant - this._debutLectures);
      this._nbLectures = 0;
      this._debutLectures = maintenant;
    }
    const g = this._manette();
    if (!g) {
      this.info.connectee = false;
      return;
    }
    const info = this.info;
    info.connectee = true;
    info.nom = g.id.replace(/\s*\((XInput )?STANDARD GAMEPAD[^)]*\)/i, "").replace(/\s*\(Vendor: \w+ Product: \w+\)/i, "")
      .replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, "").trim() || g.id;
    info.nb_axes = g.axes.length;
    info.nb_boutons = g.buttons.length;
    const axes = Array.from(g.axes);
    const boutons = g.buttons.map((b) => (b.pressed ? 1 : 0));
    const chapeaux = chapeauxDepuis(g);
    const d = this._dernier;
    if (d && egal(d.axes, axes) && egal(d.boutons, boutons) && egalChapeaux(d.chapeaux, chapeaux)) return;
    // gamepad.timestamp partage l'horloge de performance.now() ; par sûreté, s'il est
    // incohérent (autre origine, valeur nulle), on prend l'heure de la lecture.
    const ts = g.timestamp;
    const t = (ts && ts <= maintenant + 1 && maintenant - ts < 500 ? ts : maintenant) / 1000;
    const ech = { t: d && t < d.t ? d.t : t, axes, boutons, chapeaux };
    this._dernier = ech;
    this._tampon.push(ech);
    this._nouveaux.push(ech);
    info.nb_changements++;
    if (this._tampon.length > 4000 && this._tampon[0].t < ech.t - DUREE_TAMPON_S) {
      const limite = ech.t - DUREE_TAMPON_S;
      let n = 0;
      while (n < this._tampon.length && this._tampon[n].t < limite) n++;
      this._tampon.splice(0, n);
    }
    if (this._nouveaux.length > 200000) this._nouveaux.splice(0, this._nouveaux.length - 200000);
  }

  dernier() {
    return this._tampon.length ? this._tampon[this._tampon.length - 1] : null;
  }

  depuis(tMin) {
    const res = [];
    for (let i = this._tampon.length - 1; i >= 0; i--) {
      if (this._tampon[i].t < tMin) break;
      res.push(this._tampon[i]);
    }
    return res.reverse();
  }

  /** Intervalle médian entre deux changements rapprochés (≈ période de la manette). */
  intervalleRapportsMs(fenetreS = 2.0) {
    const tp = this._tampon;
    if (tp.length < 2) return null;
    const limite = tp[tp.length - 1].t - fenetreS;
    const temps = [];
    for (let i = tp.length - 1; i >= 0; i--) {
      if (tp[i].t < limite) break;
      temps.push(tp[i].t);
    }
    const ecarts = [];
    for (let i = 0; i + 1 < temps.length; i++) {
      const e = (temps[i] - temps[i + 1]) * 1000;
      if (e > 0 && e < 25) ecarts.push(e);
    }
    if (ecarts.length < 30) return null;
    ecarts.sort((a, b) => a - b);
    return ecarts[Math.floor(ecarts.length / 2)];
  }

  prendreNouveaux() {
    const lot = this._nouveaux;
    this._nouveaux = [];
    return lot;
  }
}

function egal(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function egalChapeaux(a, b) {
  return a.length === b.length && a.every((h, i) => h[0] === b[i][0] && h[1] === b[i][1]);
}
