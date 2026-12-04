// Exercice « Pose, saute, tire » : séparer les temps du speedflip.
//   1. 1er saut  2. Pose : stick en diagonale, PAUSE immobile  3. 2e saut dans la zone
//   4. Tire : ensuite seulement, stick vers le bas (cancel)
// Quatre voyants s'allument au fur et à mesure.

import * as geo from "../geometrie.js";
import { BON, MAUVAIS } from "../analyse.js";
import { DOUBLE_SAUT, SAUT_SIMPLE, Detecteur } from "../detection.js";
import { avanceCancelMs, pointCancel } from "../mesures.js";
import { BLEU, FOND, JAUNE, LIGNE, ORANGE, ROUGE, TEXTE, TEXTE_DOUX, VERT, avecAlpha, draw, texte } from "../theme.js";
import { Exercice, Retour } from "./base.js";
import { debutPose, enZone } from "./outils.js";
import { fx, g, sx } from "../outils.js";
import { anglais, tr, trf } from "../langue.js";

const OK = "ok", RATE = "rate", EN_COURS = "en_cours";
const ETAPES = ["1er saut", "Pose", "2e saut", "Tire"];

export class PoseSauteTire extends Exercice {
  constructor(conf) {
    super(conf);
    this.cle = "pose_saute_tire";
    this.bandeau = true;
    this.hauteur_bandeau = 0.13;
    const c = conf.pose_saute_tire;
    this.pauses = c.pauses_ms.map((p) => Math.trunc(p));
    if (!this.pauses.length) this.pauses = [0];
    this.nb_niveaux = this.pauses.length;
    this.rayon = c.rayon_immobile;
    this.delai_tirer_s = c.delai_tirer_max_ms / 1000;
    this.pour_monter = Math.max(1, Math.trunc(c.reussites_pour_monter));
    this.det = new Detecteur(conf);
    this.suivie = null;
    this.evaluee = null;
    this.voyants = [null, null, null, null];
    this.progres_pose = 0;
    this.fenetre_ms = conf.detection.fenetre_2e_saut_ms;
    this.reste_saut = 0;
    this._signal_pour = null;
  }

  pauseMinMs() {
    return this.avance ? 0 : this.pauses[this.niveau - 1];
  }

  niveauxUtiles() {
    return !this.avance;
  }

  etapes() {
    return this.avance ? ["1er saut", "Diagonale", "2e saut", "Tire"] : ETAPES;
  }

  explicationAvance() {
    return tr("Pose, saute, tire : plus de pause imposée. Le stick doit juste passer par la diagonale et le 2e saut partir dans la zone ; tirer reste à faire APRÈS le 2e saut.");
  }

  libelleNiveau() {
    const p = this.pauseMinMs();
    return p > 0 ? trf("pause minimale {p} ms.", { p }) : tr("plus de pause imposée : vitesse réelle !");
  }

  consigne() {
    if (this.avance) {
      return tr("Mode avancé : 1er saut, stick vers la diagonale (11 h ou 1 h) sans t'arrêter, 2e saut pendant qu'il est dans la zone, et seulement ensuite tire le stick vers le bas.");
    }
    const p = this.pauseMinMs();
    const pose = p > 0 ? trf("stick en diagonale (11 h ou 1 h), PAUSE immobile au moins {p} ms", { p }) : tr("stick en diagonale (11 h ou 1 h), posé");
    return trf("1er saut, {pose}, 2e saut, et seulement ensuite tire le stick vers le bas.", { pose }) + this.texteProgression();
  }

  tentativeAffichee() {
    return this.suivie;
  }

  traiter(e) {
    return this._maj(e.t, this.det.ajouter(e));
  }

  avancer(t) {
    return this._maj(t, this.det.avancer(t));
  }

  _maj(t, terminees) {
    let retour = null;
    for (const f of terminees) if (f !== this.evaluee && f.t1 !== null) retour = this._evaluer(f) || retour;
    const c = this.det.courante;
    if (c === null) return retour;
    if (c !== this.suivie) {
      this.suivie = c;
      this.voyants = [OK, EN_COURS, EN_COURS, null];
      this.progres_pose = 0;
      this.reste_saut = 1;
    }
    if (c === this.evaluee) return retour;
    if (c.t2 === null) {
      this.reste_saut = Math.max(0, 1 - ((t - c.t1) * 1000) / this.fenetre_ms);
      this._poseEnDirect(c, t);
      return retour;
    }
    if (pointCancel(c, this.conf.speedflip.seuil_cancel_y) !== null || t >= c.t2 + this.delai_tirer_s) {
      return this._evaluer(c) || retour;
    }
    this.reste_saut = 0;
    this.voyants[2] = c.type !== DOUBLE_SAUT && enZone(this.conf, c.x2, c.y2) ? OK : RATE;
    this.voyants[3] = EN_COURS;
    return retour;
  }

  _pauseMs(c, t) {
    const p = debutPose(c.entrees, t, this.conf, 0, this.rayon);
    if (p === null) return null;
    return Math.max(0, (t - Math.max(p[1], c.t1)) * 1000);
  }

  _poseEnDirect(c, t) {
    const pause = this._pauseMs(c, t);
    const pMin = this.pauseMinMs();
    if (pause === null) {
      this.progres_pose = 0;
      this.voyants[1] = EN_COURS;
      return;
    }
    this.progres_pose = pMin <= 0 ? 1 : Math.min(1, pause / pMin);
    if (this.progres_pose >= 1) {
      this.voyants[1] = OK;
      if (pMin > 0 && this._signal_pour !== c) {
        this._signal_pour = c;
        this.sons_a_jouer.push("signal");
      }
    } else {
      this.voyants[1] = EN_COURS;
    }
  }

  _evaluer(c) {
    this.evaluee = c;
    this.reste_saut = 0;
    if (c !== this.suivie) this.suivie = c;
    const sp = this.conf.speedflip, an = this.conf.analyse;
    const pMin = this.pauseMinMs();
    const v = [OK, null, null, null];

    if (c.type === SAUT_SIMPLE || c.t2 === null) {
      v[1] = this.progres_pose < 1 ? RATE : OK;
      v[2] = RATE;
      this.voyants = v;
      return new Retour(trf("Étape 3 ratée : pas de 2e saut (il doit suivre le 1er en moins de {s} s).", { s: g(this.conf.detection.fenetre_2e_saut_ms / 1000) }), false, MAUVAIS);
    }

    const pause = this._pauseMs(c, c.t2) || 0;
    const zoneAuSaut = c.type !== DOUBLE_SAUT && enZone(this.conf, c.x2, c.y2);
    const jamaisZone = !c.entrees.some((e) => c.t1 <= e.t && e.t <= c.t2 && enZone(this.conf, e.x, e.y));
    const avance = c.type !== DOUBLE_SAUT ? avanceCancelMs(c, this.conf) : null;
    const limite = this.avance ? an.avance_limite_ms : an.avance_bon_min_ms;
    const anticipe = avance !== null && avance < limite;
    const leger = avance !== null && !anticipe && avance < an.avance_bon_min_ms;
    const pc = pointCancel(c, sp.seuil_cancel_y);
    const cancelMs = pc === null ? null : (pc.t - c.t2) * 1000;
    const cancelOk = cancelMs !== null && cancelMs <= this.delai_tirer_s * 1000 && !anticipe;

    v[1] = !jamaisZone && pause >= pMin ? OK : RATE;
    v[2] = zoneAuSaut ? OK : RATE;
    v[3] = cancelOk ? OK : RATE;
    this.voyants = v;
    this.progres_pose = v[1] === OK ? 1 : pMin > 0 ? Math.min(1, pause / pMin) : 0;

    const ang = c.angle2;
    let details = trf("2e saut à {a}° ({h})", { a: sx(ang), h: geo.angleVersHorloge(ang) });
    if (!this.avance) details = trf("Pause {p} ms (min {min})", { p: fx(pause), min: pMin }) + " · " + details;
    details += " · " + (avance !== null ? trf("avance du cancel {ms} ms", { ms: sx(avance) }) : tr("avance du cancel —"));
    if (cancelMs !== null) details += " · " + trf("cancel à {ms} ms", { ms: fx(cancelMs) });

    let txt;
    if (jamaisZone && this.avance) txt = tr("Étape 2 ratée : le stick n'est jamais passé par la diagonale (11 h ou 1 h) entre les deux sauts.");
    else if (jamaisZone) txt = tr("Étape 2 ratée : le stick n'est jamais arrivé en diagonale (11 h ou 1 h) entre les deux sauts.");
    else if (anticipe) txt = trf("Ordre raté : tu as commencé à tirer {ms} ms AVANT le 2e saut. Pose, saute, PUIS tire.", { ms: fx(-avance) });
    else if (c.type === DOUBLE_SAUT) txt = trf("Étape 3 ratée : double saut, le stick n'était pas assez poussé (amplitude {a}).", { a: fx(c.amplitude2, 2) });
    else if (!zoneAuSaut) txt = trf("Étape 3 ratée : au 2e saut le stick était à {a}°, hors de la zone ({min}–{max}°).", { a: sx(ang), min: g(sp.angle_ideal_min), max: g(sp.angle_ideal_max) });
    else if (pause < pMin) txt = trf("Étape 2 ratée : pause trop courte ({p} ms, il faut {min} ms immobile).", { p: fx(pause), min: pMin });
    else if (cancelMs === null) txt = trf("Étape 4 ratée : pas de cancel dans les {ms} ms. Tire le stick vers le bas juste après le 2e saut.", { ms: fx(this.delai_tirer_s * 1000) });
    else if (!cancelOk) txt = trf("Étape 4 ratée : cancel trop tard ({ms} ms).", { ms: fx(cancelMs) });
    else if (this.avance) {
      txt = tr("Bien enchaîné ! Diagonale, saut dans la zone, puis tire.");
      if (leger) txt += " " + trf("(Léger tirer en avance : {ms} ms, sans conséquence.)", { ms: sx(avance) });
      return new Retour(txt, true, BON, { details });
    } else {
      return new Retour(trf("Bien séparé ! Pose {p} ms, saut, puis tire.", { p: fx(pause) }), true, BON, { details });
    }
    return new Retour(txt, false, MAUVAIS, { details });
  }

  dessinerBandeau(ctx, rect, polices) {
    const etapes = this.etapes();
    const n = etapes.length;
    const r = Math.max(10, Math.min(Math.floor(rect.height / 5), Math.floor(rect.width / (n * 7))));
    const p = polices.get(Math.max(13, Math.floor(rect.height / 6)), true);
    const p2 = polices.get(Math.max(12, Math.floor(rect.height / 8)));
    const pas = rect.width / n;
    const cy = rect.top + 6 + r;
    const pMin = this.pauseMinMs();
    etapes.forEach((nom, i) => {
      const cx = rect.left + pas * (i + 0.5);
      const etat = this.voyants[i];
      if (i > 0) {
        const x0 = rect.left + pas * i - pas / 2 + r + 8, x1 = cx - r - 8;
        draw.line(ctx, LIGNE, [x0, cy], [x1, cy], 3);
        draw.polygon(ctx, LIGNE, [[x1, cy], [x1 - 9, cy - 6], [x1 - 9, cy + 6]]);
      }
      const centre = [Math.trunc(cx), Math.trunc(cy)];
      if (etat === OK) draw.circle(ctx, VERT, centre, r);
      else if (etat === RATE) draw.circle(ctx, ROUGE, centre, r);
      else {
        draw.circle(ctx, FOND, centre, r);
        const disque = (coul, frac) => {
          const h = Math.trunc(2 * r * frac);
          if (h <= 0) return;
          ctx.save();
          ctx.beginPath();
          ctx.rect(centre[0] - r, centre[1] + r - h, 2 * r, h);
          ctx.clip();
          draw.circle(ctx, coul, centre, r);
          ctx.restore();
        };
        if (i === 1 && etat === EN_COURS && this.progres_pose > 0) disque(avecAlpha(JAUNE, 200), this.progres_pose);
        let bord = etat === EN_COURS ? JAUNE : LIGNE;
        if (i === 2 && etat === EN_COURS) {
          bord = this.reste_saut > 1 / 3 ? BLEU : ORANGE;
          disque(avecAlpha(bord, 170), this.reste_saut);
        }
        draw.circle(ctx, bord, centre, r, 3);
      }
      texte(ctx, p, `${i + 1} · ${tr(nom)}`, etat ? TEXTE : TEXTE_DOUX, [cx, cy + r + 6], "midtop");
      const limiteTxt = i === 1 && pMin > 0 ? `≥ ${pMin} ms` : i === 2 ? (anglais() ? `< ${g(this.fenetre_ms / 1000)} s` : `< ${g(this.fenetre_ms / 1000)} s`.replace(".", ",")) : null;
      if (limiteTxt) texte(ctx, p2, limiteTxt, TEXTE_DOUX, [cx, cy + r + 8 + p.get_linesize()], "midtop");
    });
  }
}
