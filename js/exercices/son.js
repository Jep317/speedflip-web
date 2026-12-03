// Petits sons (générés, aucun fichier). Optionnels : [exercices] son.
// Le navigateur n'autorise le son qu'après un clic ou une touche dans la page.

const SONS = {
  reussi: [880, 90], rate: [240, 160], signal: [660, 60], temps: [1000, 40],
  decompte: [440, 35], t1: [523, 35], t2: [659, 35], t3: [784, 35], t4: [1047, 35],
  tp: [587, 25],
  compte: [660, 120], go: [1320, 300], objectif: [1175, 250],
};

let contexte = null;

/** À appeler sur un clic / une touche : débloque le son. */
export function activerAudio() {
  try {
    if (!contexte) contexte = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" });
    if (contexte.state === "suspended") contexte.resume();
  } catch {
    contexte = null;
  }
}

export function audioActif() {
  return contexte !== null && contexte.state === "running";
}

export class Sons {
  constructor(conf) {
    const ex = conf.exercices;
    this.actif = Boolean(ex.son);
    this.volume = Number(ex.volume);
  }

  jouer(nom) {
    if (!this.actif || !(nom in SONS) || !audioActif()) return;
    const [f, ms] = SONS[nom];
    const t0 = contexte.currentTime;
    const duree = ms / 1000;
    const osc = contexte.createOscillator();
    const gain = contexte.createGain();
    osc.type = "sine";
    osc.frequency.value = f;
    // enveloppe : pas de clic au début / à la fin
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(this.volume, t0 + Math.min(0.0045, duree / 3));
    gain.gain.setValueAtTime(this.volume, Math.max(t0 + 0.005, t0 + duree - 0.009));
    gain.gain.linearRampToValueAtTime(0, t0 + duree);
    osc.connect(gain).connect(contexte.destination);
    osc.start(t0);
    osc.stop(t0 + duree + 0.01);
  }
}
