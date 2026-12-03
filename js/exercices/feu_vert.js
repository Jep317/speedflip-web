// Exercice « Feu vert » : le timing de l'appui du 2e saut.
// Quand le stick est posé dans la zone diagonale idéale ET y est stable, la zone s'allume
// en vert (+ petit son) : il faut appuyer sur Saut pendant qu'elle est allumée.
// Le cancel n'est pas demandé, mais il est jugé pour info.

import * as geo from "../geometrie.js";
import { BON, INFO, MAUVAIS, MOYEN, niveauAvance, niveauSeuils } from "../analyse.js";
import { avanceCancelMs, vitesseStick } from "../mesures.js";
import { ECHELLE_EXT } from "../vue_stick.js";
import { FOND, ORANGE, ROUGE, TEXTE, TEXTE_DOUX, VERT, avecAlpha, croix, draw, etoile, rond, texte } from "../theme.js";
import { Exercice, Retour } from "./base.js";
import { debutPose, enZone } from "./outils.js";
import { fx, g, sx } from "../outils.js";

const GARDE_S = 3.0;
const TRACE_AVANT_S = 0.35;
const TRACE_APRES_S = 0.15;
const COUL_AVANT = [255, 215, 60];
const COUL_APRES = [255, 95, 185];
const COULEUR_NIV = { [BON]: VERT, [MOYEN]: ORANGE, [MAUVAIS]: ROUGE };
const INFO_CANCEL = " Puis tire vers le bas : le cancel est jugé à part, pour info.";

export class FeuVert extends Exercice {
  constructor(conf) {
    super(conf);
    this.cle = "feu_vert";
    const fv = conf.feu_vert;
    this.durees = fv.durees_signal_ms.map((d) => Math.trunc(d));
    if (!this.durees.length) this.durees = [0];
    this.nb_niveaux = this.durees.length;
    this.stable_s = fv.stable_ms / 1000;
    this.tolerance = fv.tolerance_chemin;
    this.pour_monter = Math.max(1, Math.trunc(fv.reussites_pour_monter));
    this.entrees = [];
    this.etat = "attente";
    this._signal_pour = null;
    this.trace = null;
    this.cancel = null;
  }

  dureeMs() {
    return this.durees[this.niveau - 1];
  }

  consigne() {
    const d = this.dureeMs();
    let txt;
    if (this.avance) {
      if (d > 0) {
        txt = `Mode avancé : balaie le stick vers la diagonale (11 h ou 1 h) sans t'arrêter. La zone s'allume dès que tu y entres : appuie sur Saut avant qu'elle s'éteigne (feu : ${d} ms). Puis ressors de la zone.`;
      } else {
        txt = "Mode avancé, dernier niveau : plus de feu vert. Saute pendant que le stick passe dans la diagonale, sans t'arrêter. Puis ressors de la zone.";
      }
      return txt + INFO_CANCEL + this.texteProgression();
    }
    if (d > 0) {
      txt = `Pose le stick en diagonale (11 h ou 1 h) et garde-le immobile. Quand la zone s'allume en vert, appuie sur Saut avant qu'elle s'éteigne (feu : ${d} ms). Puis ressors de la zone.`;
    } else {
      txt = "Dernier niveau : plus de feu vert. Pose le stick en diagonale, attends qu'il soit immobile et saute quand tu le sens. Puis ressors de la zone.";
    }
    return txt + INFO_CANCEL + this.texteProgression();
  }

  explicationAvance() {
    return "Feu vert : la zone s'allume dès que le stick y entre, sans attendre qu'il soit immobile. Il suffit que l'appui tombe dans la zone pendant le feu.";
  }

  libelleNiveau() {
    const d = this.dureeMs();
    return d > 0 ? `feu de ${d} ms.` : "plus de signal !";
  }

  enZone(x, y) {
    return enZone(this.conf, x, y);
  }

  pret(t) {
    const p = debutPose(this.entrees, t, this.conf, this.tolerance);
    if (p === null) return null;
    if (this.avance) return [p[0], p[0]];
    return [p[0], p[1] + this.stable_s];
  }

  allume(t) {
    const d = this.dureeMs();
    if (this.etat !== "attente" || d <= 0) return false;
    const p = this.pret(t);
    return p !== null && p[1] <= t && t <= p[1] + d / 1000;
  }

  traiter(e) {
    this.entrees.push(e);
    let n = 0;
    while (this.entrees.length - n > 1 && this.entrees[n + 1].t < e.t - GARDE_S) n++;
    if (n) this.entrees.splice(0, n);
    if (this.etat === "eteint" && !this.enZone(e.x, e.y)) this.etat = "attente";
    if (this.trace !== null && this.trace.t < e.t
      && (e.t <= this.trace.t + TRACE_APRES_S || (this.cancel !== null && "attente" in this.cancel))) {
      this.trace.apres.push([e.x, e.y]);
    }
    this._suivreCancel(e.t);
    if (this.appuiSaut(e)) {
      const r = this._essai(e);
      if (r.reussi !== null) {
        this.cancel = { attente: e.t };
        this.trace = { t: e.t, appui: [e.x, e.y], reussi: r.reussi, apres: [[e.x, e.y]],
          avant: this.entrees.filter((a) => a.t >= e.t - TRACE_AVANT_S).map((a) => [a.x, a.y]) };
      }
      return r;
    }
    return null;
  }

  avancer(t) {
    this._suivreCancel(t);
    if (this.etat !== "attente") return null;
    const p = this.pret(t);
    if (p === null || p[1] > t) return null;
    const d = this.dureeMs();
    if (d <= 0) return null;
    if (this._signal_pour !== p[1]) {
      this._signal_pour = p[1];
      this.sons_a_jouer.push("signal");
    }
    if (t > p[1] + d / 1000) {
      this.etat = "eteint";
      this.trace = null;
      this.cancel = null;
      return new Retour(`Trop tard : le feu vert s'est éteint (${d} ms). Saute dès qu'il s'allume.`, false, MAUVAIS,
        { details: "Ressors de la zone puis reviens pour l'essai suivant." });
    }
    return null;
  }

  _essai(e) {
    const t = e.t;
    if (this.etat === "eteint") return new Retour("Ressors de la zone puis reviens pour un nouvel essai.", null, INFO);
    const an = this.conf.analyse;
    const ang = geo.angleDeg(e.x, e.y);
    const [vit] = vitesseStick({ entrees: [...this.entrees] }, t, an.vitesse_fenetre_ms);
    let etatStick;
    if (vit <= an.vitesse_stable_max) etatStick = "stable";
    else if (vit <= an.vitesse_mouvement_min) etatStick = "bouge un peu";
    else etatStick = "en mouvement";
    const p = this.pret(t);
    const zoneMs = p ? (t - p[0]) * 1000 : 0;
    let details = `Angle ${sx(ang)}° (${geo.angleVersHorloge(ang)}) · stick ${etatStick} (${fx(vit, 1)}/s) · ${fx(zoneMs)} ms en zone avant l'appui`;
    const d = this.dureeMs();
    const jeu = this.conf.jeu;
    const sp = this.conf.speedflip;
    if (p !== null) this.etat = "eteint";

    if (!geo.depasseZoneMorteDodge(e.x, e.y, jeu.zone_morte_dodge, jeu.forme_zone_morte_dodge)) {
      return new Retour(`Stick au centre (amplitude ${fx(geo.amplitude(e.x, e.y), 2)}) : ce serait un double saut.`, false, MAUVAIS, { details });
    }
    if (p === null) {
      return new Retour(`Hors de la zone (${sx(ang)}°) : vise ${g(sp.angle_ideal_min)}–${g(sp.angle_ideal_max)}° à gauche ou à droite.`, false, MAUVAIS, { details });
    }
    if (t < p[1]) {
      let txt;
      if (d > 0) {
        txt = etatStick !== "stable" ? "Trop tôt : stick encore en mouvement, attends le feu vert."
          : `Trop tôt : en zone depuis ${fx(zoneMs)} ms seulement, attends le feu vert.`;
      } else {
        txt = etatStick !== "stable" ? "Trop tôt : stick encore en mouvement. Pose-le, puis saute."
          : `Trop tôt : en zone depuis ${fx(zoneMs)} ms seulement. Laisse-le se poser.`;
      }
      return new Retour(txt, false, MAUVAIS, { details });
    }
    if (d > 0 && t > p[1] + d / 1000) return new Retour(`Trop tard : le feu vert s'était éteint (${d} ms).`, false, MAUVAIS, { details });
    const reaction = (t - p[1]) * 1000;
    if (d > 0) details += ` · ${fx(reaction)} ms après le feu`;
    if (this.avance) return new Retour(`Dans la zone ! Appui à ${sx(ang)}° (${geo.angleVersHorloge(ang)}), stick ${etatStick}.`, true, BON, { details });
    return new Retour(`Feu vert ! Appui à ${sx(ang)}° (${geo.angleVersHorloge(ang)}), stick posé.`, true, BON, { details });
  }

  dessinerCercle(ctx, ecran, cx, cy, rayon, polices, dernier, maintenant) {
    const sp = this.conf.speedflip, jeu = this.conf.jeu;
    const a0 = sp.angle_ideal_min, a1 = sp.angle_ideal_max;
    const zm = jeu.zone_morte_dodge;
    const allume = this.allume(maintenant);
    const coteStick = dernier === null ? 0 : dernier.x < 0 ? -1 : 1;
    const pt = (angle, r) => ecran(...geo.pointPolaire(angle, r));

    for (const signe of [-1, 1]) {
      const angles = [];
      for (let i = 0; i <= 20; i++) angles.push(signe * (a0 + ((a1 - a0) * i) / 20));
      const poly = [...angles.map((a) => pt(a, 1.0)), ...[...angles].reverse().map((a) => pt(a, zm))];
      if (allume && signe === coteStick) {
        draw.polygon(ctx, avecAlpha(VERT, 170), poly);
        draw.polygon(ctx, VERT, poly, 4);
      } else if (this.dureeMs() > 0) {
        draw.polygon(ctx, avecAlpha(VERT, 70), poly, 2);
      }
    }

    if (allume) {
      const p = this.pret(maintenant);
      const reste = Math.max(0, 1 - (maintenant - p[1]) / (this.dureeMs() / 1000));
      const angles = [];
      for (let i = 0; i <= 20; i++) angles.push(coteStick * (a0 + ((a1 - a0) * reste * i) / 20));
      draw.lines(ctx, [240, 245, 240], false, angles.map((a) => ecran(...geo.pointPolaire(a, 1.0))), 5);
    } else if (this.etat === "eteint") {
      texte(ctx, polices.get(Math.max(14, Math.floor(rayon / 11)), true), "ressors de la zone", TEXTE_DOUX, [cx, cy + rayon * 0.72], "center");
    }
    this._dessinerTrace(ctx, ecran, rayon, polices);
    this._dessinerCancel(ctx, ecran, cx, cy, rayon, polices);
    if (dernier !== null) {
      rond(ctx, allume ? TEXTE : this.enZone(dernier.x, dernier.y) ? VERT : TEXTE_DOUX, ecran(dernier.x, dernier.y), Math.max(7, Math.floor(rayon / 22)));
    }
  }

  _suivreCancel(t) {
    const c = this.cancel;
    if (c === null || !("attente" in c)) return;
    const t2 = c.attente;
    const an = this.conf.analyse;
    const seuil = this.conf.speedflip.seuil_cancel_y;
    const attenteMax = this.conf.match.cancel_tente_max_ms / 1000;
    const pc = this.entrees.find((e) => e.t >= t2 && e.y < -seuil) ?? null;
    if (pc === null) {
      if (t > t2 + attenteMax) {
        this.cancel = { niveau: MAUVAIS, titre: "PAS DE CANCEL", detail: `stick pas tiré vers le bas dans les ${fx(attenteMax * 1000)} ms` };
      }
      return;
    }
    const cMs = (pc.t - t2) * 1000;
    const avance = avanceCancelMs({ t2, entrees: [...this.entrees] }, this.conf);
    let niv = niveauSeuils(cMs, an.cancel_ideal_max_ms, an.cancel_limite_ms);
    let titre = { [BON]: "BON", [MOYEN]: "UN PEU LENT", [MAUVAIS]: "TROP LENT" }[niv];
    let detail = `${fx(cMs)} ms après l'appui (bon ≤ ${g(an.cancel_ideal_max_ms)})`;
    if (avance !== null && avance < an.avance_bon_min_ms) {
      if (niveauAvance(avance, this.conf) === MAUVAIS) {
        [niv, titre] = [MAUVAIS, "TROP TÔT"];
        detail = `tiré ${fx(-avance)} ms AVANT l'appui : saute d'abord, puis tire`;
      } else {
        detail += ` · léger tirer en avance ${sx(avance)} ms, sans gravité`;
      }
    }
    this.cancel = { niveau: niv, titre, detail, point: [pc.x, pc.y] };
  }

  _dessinerTrace(ctx, ecran, rayon, polices) {
    const tr = this.trace;
    if (tr === null) return;
    const w = Math.max(3, Math.floor(rayon / 60));
    for (const [pts, coul] of [[tr.avant, COUL_AVANT], [tr.apres, COUL_APRES]]) {
      if (pts.length >= 2) {
        const ecr = pts.map(([x, y]) => ecran(x, y));
        draw.lines(ctx, FOND, false, ecr, w + 4);
        draw.lines(ctx, coul, false, ecr, w);
      }
    }
    const [x, y] = tr.appui;
    const [px, py] = ecran(x, y);
    const r = Math.max(10, Math.floor(rayon / 18));
    etoile(ctx, tr.reussi ? VERT : ROUGE, [px, py], r);
    const ang = geo.angleDeg(x, y);
    texte(ctx, polices.get(Math.max(14, Math.floor(rayon / 12)), true), `${sx(ang)}°`, tr.reussi ? VERT : ROUGE,
      [px + (x >= 0 ? r + 6 : -r - 6), py], x >= 0 ? "midleft" : "midright");
  }

  _dessinerCancel(ctx, ecran, cx, cy, rayon, polices) {
    const tr = this.trace, c = this.cancel;
    if (c !== null && "point" in c) {
      croix(ctx, COULEUR_NIV[c.niveau], ecran(...c.point), Math.max(8, Math.floor(rayon / 22)), Math.max(3, Math.floor(rayon / 60)));
    }
    if (tr === null) return;
    const angAppui = `${sx(geo.angleDeg(...tr.appui))}°`;
    const appui = tr.reussi ? [VERT, "DANS LA ZONE", angAppui] : [ROUGE, "RATÉ", angAppui];
    let cancel;
    if (c === null) cancel = [TEXTE_DOUX, "—", ""];
    else if ("attente" in c) cancel = [TEXTE_DOUX, "…", "tire vers le bas"];
    else cancel = [COULEUR_NIV[c.niveau], c.titre, c.detail];
    const pLib = polices.get(Math.max(13, Math.floor(rayon / 15)));
    const pVal = polices.get(Math.max(18, Math.floor(rayon / 9)), true);
    const pDet = polices.get(Math.max(12, Math.floor(rayon / 17)));
    const x = cx + rayon * ECHELLE_EXT + 12;
    let y = cy + rayon * 0.05;
    for (const [lib, [coul, titre, detail]] of [["Appui", appui], ["Cancel (pour info)", cancel]]) {
      y = texte(ctx, pLib, lib, TEXTE_DOUX, [x, y]).bottom;
      y = texte(ctx, pVal, titre, coul, [x, y]).bottom;
      for (const morceau of detail.split(" · ")) {
        if (morceau) y = texte(ctx, pDet, morceau, coul === TEXTE_DOUX ? TEXTE_DOUX : coul, [x, y]).bottom;
      }
      y += Math.floor(pLib.get_linesize() / 2);
    }
  }
}
