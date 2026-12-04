// Panneau de droite : manette, touches en direct, score + verdict + mesures, liste.

import { BON, INFO, MAUVAIS, MOYEN } from "./analyse.js";
import { DOUBLE_SAUT, EN_COURS, FLIP } from "./detection.js";
import { BLEU, FOND, JAUNE, LIGNE, ORANGE, PANNEAU, ROUGE, TEXTE, TEXTE_DOUX, VERT, Rect, draw, pastille, texte, texteMultiligne } from "./theme.js";
import { fx, sx } from "./outils.js";
import { tr, trf } from "./langue.js";

export const COULEUR_NIVEAU = { [BON]: VERT, [MOYEN]: ORANGE, [MAUVAIS]: ROUGE, [INFO]: TEXTE };
const GRIS_IGNORE = [95, 100, 115];
const COURT = { "Speedflip partiel": "partiel", "Flip diagonal": "diagonal" };

/** pied : lignes de raccourcis en bas du panneau (false quand la barre HTML les remplace). */
export const options = { pied: true };

export function couleurScore(score) {
  return score >= 80 ? VERT : score >= 50 ? ORANGE : ROUGE;
}

export function dessiner(ctx, rect, info, polices, conf, dernier, tentative, analyse, historique, vueBrute,
  echBrut, pleinEcran, intervalleMs, modeMatch, assignation = null, contenu = null) {
  draw.rect(ctx, PANNEAU, rect, 0, 12);
  const x = rect.left + 18;
  let y = rect.top + 12;
  const pTitre = polices.get(Math.max(16, Math.floor(rect.height / 32)), true);
  const p = polices.get(Math.max(13, Math.floor(rect.height / 46)));
  const ls = p.get_linesize();

  if (!info.processus_vivant) {
    texte(ctx, p, tr("Lecture manette impossible dans ce navigateur (utilise Chrome ou Edge)"), ROUGE, [x, y]);
    return;
  }
  if (info.connectee && !options.pied) {
    // Barre HTML : manette, fréquence et mode y sont déjà affichés.
  } else if (info.connectee) {
    texte(ctx, p, info.nom, VERT, [x, y]);
    y += ls;
    const freq = intervalleMs ? trf("manette ≈ {hz} Hz ({ms} ms)", { hz: fx(1000 / intervalleMs), ms: fx(intervalleMs, 1) }) : tr("manette : bouge le stick pour mesurer");
    texte(ctx, p, trf("Lecture {hz} Hz", { hz: fx(info.frequence_hz) }) + `  ·  ${freq}`, TEXTE_DOUX, [x, y]);
  } else {
    texte(ctx, p, tr("Aucune manette — branche-la et appuie sur un bouton."), ORANGE, [x, y]);
  }
  if (options.pied || !info.connectee) y += ls;
  if (options.pied) texte(ctx, p, tr("Mode : ") + (modeMatch ? tr("MATCH (seuls les speedflips comptent)") : tr("entraînement")), modeMatch ? JAUNE : TEXTE_DOUX, [x, y]);
  y += options.pied ? ls + 6 : 0;

  if (info.connectee && dernier !== null) {
    let xp = x;
    let r = null;
    for (const [cle, lib, actif, coul] of [["saut", "Saut", dernier.saut, TEXTE], ["boost", "Boost", dernier.boost, ORANGE],
      ["accelerer", "Accél", dernier.accel, VERT], ["air_roll", "Roll", dernier.roll, BLEU],
      ["air_roll_gauche", "Roll G", dernier.roll_g, BLEU], ["air_roll_droite", "Roll D", dernier.roll_d, BLEU]]) {
      if (assignation !== null && !assignation[cle]) continue;
      r = pastille(ctx, p, tr(lib), actif, coul, [xp, y]);
      xp = r.right + 5;
    }
    if (r !== null) y = r.bottom + 12;
  }

  if (vueBrute) vueBruteDessin(ctx, rect, x, y, echBrut, polices, pTitre, p);
  else if (contenu !== null) contenu(ctx, rect, x, y, pTitre, p);
  else {
    y = dessinerTentative(ctx, rect, x, y, tentative, analyse, polices, pTitre, p);
    const hPied = !options.pied ? 8 : 5 * polices.get(Math.max(12, Math.floor(rect.height / 54))).get_linesize() + 14;
    liste(ctx, rect, x, y, historique, pTitre, p, modeMatch, rect.bottom - hPied);
  }

  if (!options.pied) return;
  const etat = pleinEcran ? tr("oui") : tr("non");
  const pPied = polices.get(Math.max(12, Math.floor(rect.height / 54)));
  let yb = rect.bottom - 8;
  for (const ligne of [trf("[T] plein écran : {etat}  ·  [V] réglages  ·  [L] langue", { etat }),
    tr("[←/→] revoir  ·  [H] sessions  ·  [F] fin de match  ·  [P] image"),
    tr("[K] 3-2-1-GO  ·  [R] ralenti (←/→ pas à pas)  ·  [O] objectif"),
    tr("[Espace] direct  ·  [C] touches  ·  [D] vue brute  ·  [M] match"),
    tr("[Tab] ou Back : onglet suivant  ·  [N] nouvelle série  ·  [G] fantôme")]) {
    yb = texte(ctx, pPied, ligne, TEXTE_DOUX, [x, yb], "bottomleft").top;
  }
}

function dessinerTentative(ctx, rect, x, y, t, analyse, polices, pTitre, p) {
  const ls = p.get_linesize();
  const largeur = rect.width - 36;
  if (t === null) {
    texte(ctx, pTitre, tr("Dernière tentative"), TEXTE, [x, y]);
    y += pTitre.get_linesize();
    return texteMultiligne(ctx, p, tr("Fais un 1er saut puis un 2e saut avec le stick en diagonale."), TEXTE_DOUX, [x, y], largeur) + 10;
  }

  let r = texte(ctx, pTitre, trf("Tentative n° {n}", { n: t.numero }), TEXTE, [x, y]);
  if (t.kickoff) pastille(ctx, p, tr("kickoff"), true, JAUNE, [r.right + 10, r.top + 3]);
  y += pTitre.get_linesize() + 2;

  if (analyse === null) {
    const msg = t.type === EN_COURS ? tr("1er saut… en attente du 2e saut") : tr("Saut simple (pas de 2e saut)");
    texte(ctx, p, msg, TEXTE_DOUX, [x, y]);
    return y + ls + 10;
  }

  const pScore = polices.get(Math.max(34, Math.floor(rect.height / 13)), true);
  const rs = texte(ctx, pScore, `${analyse.score}`, couleurScore(analyse.score), [x, y]);
  const r100 = texte(ctx, p, "/100", TEXTE_DOUX, [rs.right + 4, rs.bottom - 10], "bottomleft");
  const pVerdict = polices.get(Math.max(14, Math.floor(rect.height / 40)), true);
  const xv = r100.right + 16;
  const yv = texteMultiligne(ctx, pVerdict, analyse.verdict, COULEUR_NIVEAU[analyse.niveau_verdict], [xv, y + 6], rect.right - 18 - xv);
  y = Math.max(rs.bottom, yv) + 6;
  if (analyse.resultat) {
    r = texte(ctx, p, tr("Résultat probable :"), TEXTE_DOUX, [x, y + 4]);
    pastille(ctx, p, tr(analyse.resultat), true, COULEUR_NIVEAU[analyse.niveau_resultat], [r.right + 8, y]);
    y += ls + 14;
  }
  for (const avert of analyse.avertissements) y = texteMultiligne(ctx, p, tr("Attention : ") + avert, ORANGE, [x, y], largeur) + 6;
  y = dessinerDetail(ctx, analyse.detail, polices.get(Math.max(12, Math.floor(rect.height / 54))), x, y, largeur);

  for (const m of analyse.mesures) {
    if (y > rect.bottom - 150) break;
    texte(ctx, p, m.libelle, TEXTE_DOUX, [x, y]);
    if (p.size(m.libelle)[0] + p.size(m.valeur)[0] + 16 > rect.width - 36) y += ls;
    texte(ctx, p, m.valeur, COULEUR_NIVEAU[m.niveau], [rect.right - 18, y], "topright");
    y += ls;
  }
  return y + 10;
}

const NOMS_COURTS = { angle: "Angle", cancel: "Cancel", delai: "Délai sauts", avance: "Avance / stick", boost: "Boost", air_roll: "Air roll" };

export function dessinerDetail(ctx, detail, p, x, y, largeur, seuil = 0.5) {
  const pertes = detail.filter((d) => d.points >= seuil);
  if (!pertes.length) return y;
  const ls = p.get_linesize();
  texte(ctx, p, tr("Points perdus"), TEXTE_DOUX, [x, y]);
  y += ls;
  const colNom = Math.max(...[...Object.values(NOMS_COURTS), "Avertissement"].map((n) => p.size(tr(n))[0])) + 10;
  const colVal = p.size("−00")[0] + 6;
  const largBarre = Math.max(20, largeur - colNom - colVal);
  const echelle = Math.max(25, pertes[0].points);
  for (const d of pertes) {
    const coul = COULEUR_NIVEAU[d.niveau] ?? TEXTE;
    texte(ctx, p, d.cle in NOMS_COURTS ? tr(NOMS_COURTS[d.cle]) : d.libelle, TEXTE_DOUX, [x, y]);
    const fond = new Rect(x + colNom, y + Math.floor(ls / 2) - 4, largBarre, 8);
    draw.rect(ctx, LIGNE, fond, 0, 4);
    draw.rect(ctx, coul, new Rect(fond.left, fond.top, Math.max(3, Math.trunc((largBarre * d.points) / echelle)), 8), 0, 4);
    texte(ctx, p, `−${fx(d.points)}`, coul, [x + largeur, y], "topright");
    y += ls;
  }
  return y + 6;
}

function liste(ctx, rect, x, y, historique, pTitre, p, modeMatch, bas = null) {
  draw.line(ctx, LIGNE, [x, y - 4], [rect.right - 18, y - 4], 1);
  texte(ctx, pTitre, tr("Tentatives"), TEXTE, [x, y]);
  y += pTitre.get_linesize();
  const ls = p.get_linesize();
  const place = Math.max(0, Math.floor(((bas === null ? rect.bottom - 76 : bas) - y) / ls));
  const lignes = [];
  for (const t of [...historique].reverse()) {
    if (lignes.length >= place) break;
    if (modeMatch && !t.candidat) {
      lignes.push([trf("n° {n}", { n: t.numero }) + "   " + tr("autre saut (ignoré)"), GRIS_IGNORE]);
      continue;
    }
    let txt, coul;
    if ((t.type === FLIP || t.type === DOUBLE_SAUT) && t.analyse !== null) {
      const a = t.analyse;
      txt = trf("n° {n}", { n: t.numero }) + `   ${String(a.score).padStart(3)}   `;
      if (t.type === DOUBLE_SAUT) txt += tr("double saut");
      else {
        const c = a.v.cancel_ms;
        txt += `${sx(t.angle2)}°   ` + (c !== null && c !== undefined ? `${fx(c)} ms   ` : "");
        txt += a.resultat in COURT ? tr(COURT[a.resultat]) : tr(a.resultat).toLowerCase();
      }
      coul = couleurScore(a.score);
    } else {
      [txt, coul] = [trf("n° {n}", { n: t.numero }) + "   " + tr("saut simple"), TEXTE_DOUX];
      if (t.appui_tardif !== null) {
        txt += " · " + trf("2e saut trop tardif ({ms} ms)", { ms: fx((t.appui_tardif - t.t1) * 1000) });
        coul = ORANGE;
      }
    }
    if (t.kickoff) txt += "   · KO";
    lignes.push([txt, coul]);
  }
  for (const [txt, coul] of lignes) {
    texte(ctx, p, txt, coul, [x, y]);
    y += ls;
  }
}

function vueBruteDessin(ctx, rect, x, y, ech, polices, pTitre, p) {
  const ls = p.get_linesize();
  texte(ctx, pTitre, tr("Axes (brut)"), TEXTE, [x, y]);
  y += pTitre.get_linesize();
  if (ech === null) return y;
  const larg = rect.width - 36 - 70 - 64;
  ech.axes.forEach((v, i) => {
    texte(ctx, p, trf("axe {i}", { i }), TEXTE_DOUX, [x, y]);
    const barre = new Rect(x + 70, y + Math.floor(ls / 2) - 5, larg, 10);
    draw.rect(ctx, LIGNE, barre, 0, 5);
    const fin = barre.centerx + Math.trunc((v * larg) / 2);
    draw.rect(ctx, BLEU, new Rect(Math.min(barre.centerx, fin), barre.top, Math.abs(fin - barre.centerx) || 2, 10), 0, 5);
    texte(ctx, p, sx(v, 2), TEXTE, [rect.right - 18, y], "topright");
    y += ls;
  });
  y += 10;
  texte(ctx, pTitre, tr("Boutons (brut)"), TEXTE, [x, y]);
  y += pTitre.get_linesize() + 4;
  const rB = Math.max(12, Math.floor(ls / 2) + 2);
  const parLigne = Math.max(1, Math.floor((rect.width - 36) / (2 * rB + 8)));
  ech.boutons.forEach((b, i) => {
    const c = [x + rB + (i % parLigne) * (2 * rB + 8), y + rB + Math.floor(i / parLigne) * (2 * rB + 8)];
    draw.circle(ctx, b ? ORANGE : LIGNE, c, rB);
    texte(ctx, polices.get(Math.max(11, rB)), String(i), b ? FOND : TEXTE_DOUX, c, "center");
  });
  y += Math.floor((ech.boutons.length + parLigne - 1) / parLigne) * (2 * rB + 8) + 6;
  ech.chapeaux.forEach((h, i) => {
    texte(ctx, p, trf("croix {i} : {h}", { i, h: `(${h[0]}, ${h[1]})` }), TEXTE_DOUX, [x, y]);
    y += ls;
  });
  return y;
}
