// Exercice « Calque » : la forme de la trajectoire du stick.
// Une trajectoire idéale est dessinée en fantôme sur le cercle : on la suit.

import * as geo from "../geometrie.js";
import { BON, MAUVAIS, MOYEN } from "../analyse.js";
import { DOUBLE_SAUT, FLIP, SAUT_SIMPLE, Detecteur } from "../detection.js";
import { entreeA, pointCancel } from "../mesures.js";
import { JAUNE, LIGNE, PANNEAU, TEXTE, TEXTE_DOUX, Rect, avecAlpha, draw, etoile, texte } from "../theme.js";
import { Exercice, Retour } from "./base.js";
import { enZone } from "./outils.js";
import { dist, fx, sx } from "../outils.js";
import { tr, trf } from "../langue.js";

const COUL_AVANT = [255, 215, 60];
const COUL_APRES = [255, 95, 185];
const N_POINTS = 40;

export function longueur(poly) {
  let s = 0;
  for (let i = 0; i + 1 < poly.length; i++) s += dist(poly[i], poly[i + 1]);
  return s;
}

export function reechantillonner(poly, n = N_POINTS) {
  if (poly.length < 2 || longueur(poly) < 1e-9) return poly.length ? Array.from({ length: n }, () => [...poly[0]]) : [];
  const total = longueur(poly);
  const res = [];
  let i = 0, acc = 0;
  for (let k = 0; k < n; k++) {
    const cible = (total * k) / (n - 1);
    while (i < poly.length - 2 && acc + dist(poly[i], poly[i + 1]) < cible) {
      acc += dist(poly[i], poly[i + 1]);
      i += 1;
    }
    const seg = dist(poly[i], poly[i + 1]);
    const f = seg < 1e-9 ? 0 : Math.min(1, (cible - acc) / seg);
    res.push([poly[i][0] + (poly[i + 1][0] - poly[i][0]) * f, poly[i][1] + (poly[i + 1][1] - poly[i][1]) * f]);
  }
  return res;
}

export function distanceSegment(p, a, b) {
  const [ax, ay] = a;
  const dx = b[0] - ax, dy = b[1] - ay;
  const l2 = dx * dx + dy * dy;
  const f = l2 < 1e-12 ? 0 : Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / l2));
  return [dist(p, [ax + f * dx, ay + f * dy]), f];
}

export function distancePoly(p, poly) {
  if (poly.length === 1) return dist(p, poly[0]);
  let m = Infinity;
  for (let i = 0; i + 1 < poly.length; i++) m = Math.min(m, distanceSegment(p, poly[i], poly[i + 1])[0]);
  return m;
}

export function abscisse(p, poly) {
  let meilleur = Infinity, sMeilleur = 0, acc = 0;
  for (let i = 0; i + 1 < poly.length; i++) {
    const [d, f] = distanceSegment(p, poly[i], poly[i + 1]);
    if (d < meilleur) [meilleur, sMeilleur] = [d, acc + f * dist(poly[i], poly[i + 1])];
    acc += dist(poly[i], poly[i + 1]);
  }
  return sMeilleur;
}

export function ecart(joue, calque) {
  if (!joue.length || !calque.length) return 1;
  const a = reechantillonner(joue), b = reechantillonner(calque);
  const aller = a.reduce((s, p) => s + distancePoly(p, calque), 0) / a.length;
  const retour = b.reduce((s, p) => s + distancePoly(p, joue), 0) / b.length;
  return (aller + retour) / 2;
}

export class Calque extends Exercice {
  constructor(conf) {
    super(conf);
    this.cle = "calque";
    this.bandeau = true;
    this.hauteur_bandeau = 0.08;
    this.c = conf.calque;
    this.cote = -1;
    this.source = "ideal";
    this.det = new Detecteur(conf);
    this.suivie = null;
    this.evaluee = null;
    this.rects_boutons = [];
    this.message_source = "";
  }

  calqueIdeal() {
    const c = this.c, s = this.cote;
    const diag = geo.pointPolaire(s * c.angle_flip, c.amplitude);
    const cancel = geo.pointPolaire(s * c.angle_cancel, c.amplitude);
    const pts = [[0, 0]];
    if (c.pre_orientation_x > 0) pts.push([-s * c.pre_orientation_x, 0]);
    pts.push(diag);
    const iAppui = pts.length - 1;
    pts.push(cancel);
    return [pts, iAppui];
  }

  calqueMeilleure() {
    const t = this.fournir_meilleure();
    if (!t || t.type !== FLIP || t.t2 === null) return null;
    let [pts, iAppui] = this.trajet(t);
    if (pts.length < 2) return null;
    if ((t.x2 > 0 ? 1 : -1) !== this.cote) pts = pts.map(([x, y]) => [-x, y]);
    return [pts, iAppui];
  }

  calque() {
    this.message_source = "";
    if (this.source === "meilleure") {
      const m = this.calqueMeilleure();
      if (m !== null) return m;
      this.message_source = tr("Pas encore de tentative réelle dans la Session : calque idéal.");
    }
    return this.calqueIdeal();
  }

  finTrajet(t) {
    const pc = pointCancel(t, this.conf.speedflip.seuil_cancel_y);
    let fin = t.t2 + this.c.delai_max_ms / 1000;
    if (pc !== null) fin = Math.min(fin, pc.t + this.c.maintien_ms / 1000);
    return fin;
  }

  trajet(t, jusqua = null) {
    const fin = jusqua === null ? this.finTrajet(t) : jusqua;
    const e0 = entreeA(t, t.t1);
    const es = (e0 !== null ? [e0] : []).concat(t.entrees.filter((e) => t.t1 < e.t && e.t <= fin));
    const pts = [];
    let iAppui = 0;
    for (const e of es) {
      if (t.t2 !== null && e.t <= t.t2) iAppui = pts.length;
      pts.push([e.x, e.y]);
    }
    return [pts, iAppui];
  }

  croix(dx, dy) {
    if (dx) this.cote = dx < 0 ? -1 : 1;
    if (dy) this.source = dy > 0 ? "ideal" : "meilleure";
  }

  touche(key) {
    if (key === "arrowleft" || key === "arrowright") {
      this.croix(key === "arrowleft" ? -1 : 1, 0);
      return true;
    }
    if (key === "arrowup" || key === "arrowdown") {
      this.croix(0, key === "arrowup" ? 1 : -1);
      return true;
    }
    return false;
  }

  clic(pos) {
    for (const [attr, valeur, r] of this.rects_boutons) {
      if (r.collidepoint(pos)) {
        this[attr] = valeur;
        return true;
      }
    }
    return false;
  }

  explicationAvance() {
    return tr("Calque : l'appui n'a plus besoin d'être pile sur l'étoile, n'importe où dans la zone diagonale suffit. La forme du tracé compte toujours.");
  }

  consigne() {
    const cote = this.cote < 0 ? tr("gauche (11 h)") : tr("droite (1 h)");
    const appui = this.avance ? tr("2e saut dans la zone diagonale (mode avancé)") : tr("2e saut sur l'étoile");
    return trf("Suis le calque {cote} : 1er saut, trace la montée jaune, {appui}, puis la descente rose. Côté : croix ←/→ · calque idéal / ma meilleure : croix ↑/↓ (ou clic).", { cote, appui });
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
    for (const f of terminees) if (f !== this.evaluee) retour = this._evaluer(f) || retour;
    const c = this.det.courante;
    if (c !== null && c !== this.suivie) this.suivie = c;
    if (c !== null && c !== this.evaluee && c.t2 !== null && t >= this.finTrajet(c)) retour = this._evaluer(c) || retour;
    return retour;
  }

  _evaluer(t) {
    this.evaluee = t;
    this.suivie = t;
    if (t.type === SAUT_SIMPLE || t.t2 === null) {
      return new Retour(tr("Pas de 2e saut : le calque se termine par un appui sur l'étoile puis la descente."), false, MAUVAIS);
    }
    const c = this.c;
    const [ptsC, iC] = this.calque();
    const [ptsJ, iJ] = this.trajet(t);
    const avantC = ptsC.slice(0, iC + 1), apresC = ptsC.slice(iC);
    const avantJ = ptsJ.slice(0, iJ + 1), apresJ = ptsJ.slice(iJ);
    const eMontee = ecart(avantJ, avantC);
    const eDescente = apresJ.length > 1 ? ecart(apresJ, apresC) : 1;
    const forme = 100 * Math.max(0, 1 - (eMontee + eDescente) / 2 / c.ecart_max);
    const appui = [t.x2, t.y2];
    const dAppui = dist(appui, ptsC[iC]);
    let scoreAppui = 100 * Math.max(0, 1 - dAppui / (2 * c.tolerance_appui));
    let appuiOk = dAppui <= c.tolerance_appui;
    if (this.avance) {
      appuiOk = t.type !== DOUBLE_SAUT && enZone(this.conf, t.x2, t.y2);
      scoreAppui = appuiOk ? 100 : scoreAppui;
    }
    const score = (1 - c.poids_appui) * forme + c.poids_appui * scoreAppui;
    const ang = t.angle2;
    let details = trf("Score {s} · montée écart {m} · descente écart {d} · appui à {a}° ({h}), à {e} de l'étoile",
      { s: fx(score), m: fx(eMontee, 2), d: fx(eDescente, 2), a: sx(ang), h: geo.angleVersHorloge(ang), e: fx(dAppui, 2) });
    if (this.message_source) details += " · " + this.message_source;

    if (t.type === DOUBLE_SAUT) {
      return new Retour(trf("Double saut : au 2e saut le stick était trop près du centre (amplitude {a}).", { a: fx(t.amplitude2, 2) }), false, MAUVAIS, { score, details });
    }
    if (!appuiOk) {
      const sAppui = abscisse(appui, ptsC);
      const sCible = longueur(ptsC.slice(0, iC + 1));
      let txt;
      if (sAppui < sCible - 0.05) {
        txt = this.avance ? tr("Appui trop tôt sur le tracé : tu n'étais pas encore arrivé dans la zone diagonale.")
          : tr("Appui trop tôt sur le tracé : tu n'étais pas encore arrivé sur l'étoile.");
      } else if (sAppui > sCible + 0.05) {
        txt = this.avance ? tr("Appui trop tard sur le tracé : tu redescendais déjà. Saute dans la zone, PUIS tire.")
          : tr("Appui trop tard sur le tracé : tu redescendais déjà. Saute sur l'étoile, PUIS tire.");
      } else if (this.avance) txt = trf("Appui hors de la zone diagonale ({a}°) : saute pendant que le stick y passe.", { a: sx(ang) });
      else txt = trf("Appui à côté de l'étoile ({a}°) : pose le stick sur le point d'appui.", { a: sx(ang) });
      return new Retour(txt, false, MAUVAIS, { score, details });
    }
    if (score >= c.seuil_reussite) return new Retour(trf("Tracé suivi ! (score {s})", { s: fx(score) }), true, BON, { score, details });
    const txt = eMontee >= eDescente
      ? trf("Montée irrégulière (écart {e}) : suis le tracé jaune jusqu'à l'étoile.", { e: fx(eMontee, 2) })
      : trf("Descente irrégulière (écart {e}) : tire en suivant le tracé rose.", { e: fx(eDescente, 2) });
    return new Retour(txt, false, MOYEN, { score, details });
  }

  dessinerCercle(ctx, ecran, cx, cy, rayon) {
    const [pts, iAppui] = this.calque();
    const ep = Math.max(10, Math.floor(rayon / 9));
    for (const [morceau, coul] of [[pts.slice(0, iAppui + 1), COUL_AVANT], [pts.slice(iAppui), COUL_APRES]]) {
      if (morceau.length > 1) {
        draw.lines(ctx, avecAlpha(coul, 70), false, morceau.map((p) => ecran(...p)), ep);
      }
    }
    etoile(ctx, [255, 255, 255], ecran(...pts[iAppui]), Math.max(10, Math.floor(rayon / 12)), [60, 60, 60]);
    const fin = ecran(...pts[pts.length - 1]);
    draw.circle(ctx, COUL_APRES, [Math.trunc(fin[0]), Math.trunc(fin[1])], Math.max(5, Math.floor(rayon / 30)), 2);
  }

  dessinerBandeau(ctx, rect, polices) {
    const groupes = [[tr("Côté"), "cote", [[-1, tr("Gauche 11 h")], [1, tr("Droite 1 h")]]],
      [tr("Calque"), "source", [["ideal", tr("Idéal")], ["meilleure", tr("Ma meilleure")]]]];
    let taille = Math.max(13, Math.floor(rect.height / 3));
    let p;
    while (taille > 11) {
      p = polices.get(taille, true);
      const larg = groupes.reduce((s, [t, , ch]) => s + p.size(t + " :")[0] + 10 + ch.reduce((s2, [, l]) => s2 + p.size(l)[0] + 32, 0) + 28, 0);
      if (larg <= rect.width - 32) break;
      taille -= 1;
    }
    p = polices.get(taille, true);
    this.rects_boutons = [];
    let x = rect.left + 16;
    for (const [titre, attr, choix] of groupes) {
      const r = texte(ctx, p, titre + " :", TEXTE_DOUX, [x, rect.centery], "midleft");
      x = r.right + 10;
      for (const [valeur, lib] of choix) {
        const actif = this[attr] === valeur;
        const larg = p.size(lib)[0] + 24;
        const rb = new Rect(x, rect.centery - Math.floor(p.get_linesize() / 2) - 4, larg, p.get_linesize() + 8);
        draw.rect(ctx, actif ? JAUNE : PANNEAU, rb, 0, Math.floor(rb.height / 2));
        draw.rect(ctx, actif ? JAUNE : LIGNE, rb, 2, Math.floor(rb.height / 2));
        texte(ctx, p, lib, actif ? [20, 20, 20] : TEXTE, rb.center, "center");
        this.rects_boutons.push([attr, valeur, rb]);
        x = rb.right + 8;
      }
      x += 28;
    }
    if (this.source === "meilleure" && this.calqueMeilleure() === null) {
      texte(ctx, polices.get(Math.max(12, Math.floor(rect.height / 4))), tr("(aucune tentative réelle : idéal)"), TEXTE_DOUX, [x, rect.centery], "midleft");
    }
  }
}
