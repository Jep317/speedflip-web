// Dessin de l'onglet Exercices : écran de choix (cartes) et cadre commun d'un exercice.

import * as geo from "../geometrie.js";
import * as vueStick from "../vue_stick.js";
import { BON, INFO, MAUVAIS, MOYEN } from "../analyse.js";
import { FOND, JAUNE, LIGNE, ORANGE, PANNEAU, ROUGE, TEXTE, TEXTE_DOUX, VERT, Rect, draw, melange, pastille, texte, texteMultiligne } from "../theme.js";
import * as catalogue from "./catalogue.js";
import { COLONNES, aideBascule } from "./mode.js";
import { fx } from "../outils.js";
import { tr, trf } from "../langue.js";

const COULEUR_NIVEAU = { [BON]: VERT, [MOYEN]: ORANGE, [MAUVAIS]: ROUGE, [INFO]: TEXTE };
const GRIS_TITRE = [120, 125, 140];
const GRIS_TEXTE = [95, 100, 115];

export function nbLignes(police, chaine, largeur) {
  let n = 0, ligne = "";
  for (const mot of chaine.split(/\s+/).filter(Boolean)) {
    const essai = `${ligne} ${mot}`.trim();
    if (police.size(essai)[0] > largeur && ligne) {
      n += 1;
      ligne = mot;
    } else {
      ligne = essai;
    }
  }
  return n + (ligne ? 1 : 0);
}

export function resumeStats(d) {
  if (d.essais === 0) return tr("Pas encore essayé");
  let txt = trf("{r}/{e} réussis · record : {s} d'affilée", { r: d.reussites, e: d.essais, s: d.meilleure_serie });
  if (d.niveau_max > 1) txt += " · " + trf("niveau {n}", { n: d.niveau_max });
  if (d.meilleur_score !== null) txt += " · " + trf("meilleur score {s}", { s: fx(d.meilleur_score) });
  return txt;
}

export function dessiner(ctx, rect, conf, polices, mode, dernier, trainee, maintenant) {
  if (mode.courant === null) choix(ctx, rect, polices, mode);
  else cadre(ctx, rect, conf, polices, mode, dernier, trainee, maintenant);
  annonce(ctx, rect, conf, polices, mode, maintenant);
}

export function boutonAvance(ctx, police, mode, droite, centreY) {
  const actif = mode.avance;
  const lib = actif ? tr("Mode avancé : OUI  [Y]") : tr("Mode avancé : non  [Y]");
  const larg = police.size(lib)[0] + 28, haut = police.get_linesize() + 10;
  const r = new Rect(droite - larg, centreY - Math.floor(haut / 2), larg, haut);
  draw.rect(ctx, actif ? ORANGE : PANNEAU, r, 0, Math.floor(haut / 2));
  draw.rect(ctx, actif ? ORANGE : LIGNE, r, 2, Math.floor(haut / 2));
  texte(ctx, police, lib, actif ? FOND : TEXTE_DOUX, r.center, "center");
  mode.rect_avance = r;
  return r;
}

function annonce(ctx, rect, conf, polices, mode, maintenant) {
  const a = mode.annonceVisible(maintenant);
  if (a === null) return;
  const [titre, corps] = a;
  const pTitre = polices.get(Math.max(20, Math.floor(rect.height / 26)), true);
  const p = polices.get(Math.max(15, Math.floor(rect.height / 40)));
  const larg = Math.trunc(rect.width * 0.8);
  const h = pTitre.get_linesize() + p.get_linesize() * nbLignes(p, corps, larg - 48) + 44;
  const r = new Rect(0, 0, larg, h);
  r.center = [rect.centerx, rect.top + Math.trunc(rect.height * 0.42)];
  draw.rect(ctx, [...FOND, 235], r);
  const coul = mode.avance ? ORANGE : TEXTE;
  draw.rect(ctx, coul, r, 3, 16);
  const y = texte(ctx, pTitre, titre, coul, [r.left + 24, r.top + 14]).bottom + 6;
  texteMultiligne(ctx, p, corps, TEXTE, [r.left + 24, y], larg - 48);
}

function choix(ctx, rect, polices, mode) {
  mode.rect_retour = null;
  const pTitre = polices.get(Math.max(20, Math.floor(rect.height / 24)), true);
  const p = polices.get(Math.max(14, Math.floor(rect.height / 46)));
  const rt = texte(ctx, pTitre, tr("Exercices"), TEXTE, [rect.left + 4, rect.top]);
  boutonAvance(ctx, p, mode, rect.right - 4, rt.centery);
  let y = rt.bottom;
  y = texte(ctx, p, tr("Choisis un exercice : clic, touches 1 à 4, ou stick (ou croix) + Saut (A). Back : onglet suivant."), TEXTE_DOUX, [rect.left + 4, y + 2]).bottom + 12;

  const n = catalogue.EXERCICES.length;
  const lignes = Math.floor((n + COLONNES - 1) / COLONNES);
  const marge = 14;
  const larg = (rect.width - marge * (COLONNES - 1)) / COLONNES;
  const haut = (rect.bottom - y - marge * (lignes - 1)) / lignes;
  const pNom = polices.get(Math.max(20, Math.trunc(Math.min(haut, larg) * 0.11)), true);
  const pTxt = polices.get(Math.max(14, Math.trunc(Math.min(haut, larg) * 0.065)));
  const pNum = polices.get(Math.max(16, Math.trunc(Math.min(haut, larg) * 0.08)), true);
  mode.rects_cartes = [];
  mode.zones_aide = { cartes: new Rect(rect.left, y, rect.width, rect.bottom - y), avance: mode.rect_avance };
  catalogue.EXERCICES.forEach(([cle, nom, phraseBase], i) => {
    const lig = Math.floor(i / COLONNES), col = i % COLONNES;
    const r = new Rect(rect.left + col * (larg + marge), y + lig * (haut + marge), larg, haut);
    mode.rects_cartes.push(r);
    const dispo = catalogue.disponible(cle);
    const choisie = i === mode.selection;
    draw.rect(ctx, dispo ? PANNEAU : melange(FOND, PANNEAU, 0.6), r, 0, 16);
    draw.rect(ctx, choisie ? JAUNE : LIGNE, r, choisie ? 3 : 1, 16);
    const rn = Math.max(14, Math.trunc(pNum.get_linesize() * 0.7));
    const centre = [r.left + 18 + rn, r.top + 18 + rn];
    draw.circle(ctx, choisie ? JAUNE : LIGNE, centre, rn);
    texte(ctx, pNum, String(i + 1), choisie ? FOND : TEXTE_DOUX, centre, "center");
    const x = r.left + 18;
    let yy = r.top + 18 + 2 * rn + 12;
    yy = texte(ctx, pNom, tr(nom), dispo ? TEXTE : GRIS_TITRE, [x, yy]).bottom + 6;
    const phrase = mode.avance && cle in catalogue.PHRASES_AVANCE ? catalogue.PHRASES_AVANCE[cle] : phraseBase;
    texteMultiligne(ctx, pTxt, tr(phrase), dispo ? (mode.avance ? ORANGE : TEXTE_DOUX) : GRIS_TEXTE, [x, yy], r.width - 36);
    if (!dispo) pastille(ctx, pTxt, tr("Bientôt"), true, [90, 95, 110], [r.right - 18 - pTxt.size(tr("Bientôt"))[0] - 18, r.top + 18]);
    const stats = resumeStats(mode.stats.de(mode.cleStats(cle)));
    texteMultiligne(ctx, pTxt, stats, dispo && mode.stats.de(mode.cleStats(cle)).essais ? VERT : GRIS_TEXTE,
      [x, r.bottom - 14 - pTxt.get_linesize() * (pTxt.size(stats)[0] > r.width - 36 ? 2 : 1)], r.width - 36);
  });
}

function cadre(ctx, rect, conf, polices, mode, dernier, trainee, maintenant) {
  const ex = mode.courant;
  mode.rects_cartes = [];
  const marge = 12;
  const pTitre = polices.get(Math.max(18, Math.floor(rect.height / 30)), true);
  const p = polices.get(Math.max(14, Math.floor(rect.height / 44)));

  const hBarre = pTitre.get_linesize() + 12;
  const lib = tr("← Exercices");
  const rb = new Rect(rect.left, rect.top, p.size(lib)[0] + 28, hBarre);
  draw.rect(ctx, PANNEAU, rb, 0, 10);
  draw.rect(ctx, LIGNE, rb, 1, 10);
  texte(ctx, p, lib, TEXTE, rb.center, "center");
  mode.rect_retour = rb;
  const rn = texte(ctx, pTitre, tr(ex.nom), TEXTE, [rb.right + 16, rb.centery], "midleft");
  if (!ex.disponible) pastille(ctx, p, tr("Aperçu"), true, [90, 95, 110], [rn.right + 12, rb.centery - Math.floor(p.get_linesize() / 2) - 4]);
  let droite = rect.right - 4;
  if (ex.nb_niveaux > 1 && ex.niveauxUtiles()) {
    droite = texte(ctx, pTitre, trf("Niveau {n}/{total}", { n: ex.niveau, total: ex.nb_niveaux }), JAUNE, [droite, rb.centery], "midright").left - 16;
  }
  boutonAvance(ctx, p, mode, droite, rb.centery);

  let y = rb.bottom + marge;
  const consigne = ex.consigne();
  const hCons = p.get_linesize() * nbLignes(p, consigne, rect.width - 32) + 20;
  const rc = new Rect(rect.left, y, rect.width, hCons);
  draw.rect(ctx, PANNEAU, rc, 0, 12);
  texteMultiligne(ctx, p, consigne, TEXTE, [rc.left + 16, rc.top + 10], rc.width - 32);

  const pRetour = polices.get(Math.max(16, Math.floor(rect.height / 34)), true);
  const hRet = pRetour.get_linesize() * 2 + p.get_linesize() * 2 + 30;
  const rr = new Rect(rect.left, rect.bottom - hRet, rect.width, hRet);
  draw.rect(ctx, PANNEAU, rr, 0, 12);
  if (ex.retour === null) texte(ctx, pRetour, tr("Fais un essai."), TEXTE_DOUX, [rr.left + 16, rr.top + 10]);
  else {
    const yr = texteMultiligne(ctx, pRetour, ex.retour.texte, COULEUR_NIVEAU[ex.retour.niveau], [rr.left + 16, rr.top + 10], rr.width - 32);
    if (ex.retour.details) texte(ctx, p, ex.retour.details, TEXTE_DOUX, [rr.left + 16, yr + 2]);
  }
  texte(ctx, polices.get(Math.max(12, Math.floor(rect.height / 56))),
    tr("Retour au choix : bouton Back / View de la manette · « ← Exercices » · [Retour arrière]") + " · " + trf("Mode avancé : {comment}", { comment: aideBascule(conf) }),
    TEXTE_DOUX, [rr.left + 16, rr.bottom - 8], "bottomleft");

  let hautMilieu = rc.bottom + marge;
  mode.zones_aide = { consigne: rc, retour: rr, avance: mode.rect_avance, bandeau: null };
  if (ex.bandeau) {
    const hB = Math.max(56, Math.trunc(rect.height * ex.hauteur_bandeau));
    const rbd = new Rect(rect.left, hautMilieu, rect.width, hB);
    draw.rect(ctx, PANNEAU, rbd, 0, 12);
    ex.dessinerBandeau(ctx, rbd, polices, maintenant);
    mode.zones_aide.bandeau = rbd;
    hautMilieu = rbd.bottom + marge;
  }

  const milieu = new Rect(rect.left, hautMilieu, rect.width, rr.top - marge - hautMilieu);
  const lCpt = Math.max(150, Math.trunc(milieu.width * 0.22));
  const rCercle = new Rect(milieu.left, milieu.top, milieu.width - lCpt - marge, milieu.height);
  vueStick.dessiner(ctx, rCercle, conf, polices, ex.tentativeAffichee(), trainee, dernier, maintenant);
  const [cx, cy, rayon] = vueStick.geometrieCercle(rCercle);
  ex.dessinerCercle(ctx, (x, yy) => geo.versEcran(x, yy, cx, cy, rayon), cx, cy, rayon, polices, dernier, maintenant);

  const rCpt = new Rect(rCercle.right + marge, milieu.top, lCpt, milieu.height);
  Object.assign(mode.zones_aide, { cercle: rCercle, compteurs: rCpt });
  const tuiles = [["Réussites", `${ex.reussites}`, ex.reussites ? VERT : TEXTE], ["Essais", `${ex.essais}`, TEXTE],
    ["Série en cours", `${ex.serie}`, ex.serie >= 3 ? VERT : TEXTE]];
  const hT = (rCpt.height - marge * (tuiles.length - 1)) / tuiles.length;
  const pLib = polices.get(Math.max(13, Math.trunc(Math.min(hT * 0.16, lCpt * 0.1))));
  const pVal = polices.get(Math.max(22, Math.trunc(Math.min(hT * 0.42, lCpt * 0.3))), true);
  tuiles.forEach(([lib2, val, coul], i) => {
    const r = new Rect(rCpt.left, rCpt.top + i * (hT + marge), lCpt, hT);
    draw.rect(ctx, PANNEAU, r, 0, 12);
    texte(ctx, pLib, tr(lib2), TEXTE_DOUX, [r.left + 14, r.top + 10]);
    texte(ctx, pVal, val, coul, [r.left + 14, r.centery + Math.floor(pLib.get_linesize() / 3)], "midleft");
    if (i === 2) texte(ctx, pLib, trf("record : {n}", { n: ex.meilleure_serie }), TEXTE_DOUX, [r.left + 14, r.bottom - 8], "bottomleft");
  });
}

/** Contenu du panneau de droite dans l'onglet Exercices : stats de chaque exercice. */
export function resumePanneau(mode) {
  return (ctx, rect, x, y, pTitre, p) => {
    texte(ctx, pTitre, tr("Exercices"), TEXTE, [x, y]);
    y += pTitre.get_linesize() + 2;
    y = texteMultiligne(ctx, p, tr("Stats séparées de la Session (gardées dans ce navigateur).") + (mode.avance ? " " + tr("Mode avancé : ses propres stats.") : ""),
      TEXTE_DOUX, [x, y], rect.width - 36) + 8;
    for (const [cle, nom] of catalogue.EXERCICES) {
      const dispo = catalogue.disponible(cle);
      texte(ctx, p, tr(nom) + (dispo ? "" : "  (" + tr("bientôt") + ")"), dispo ? TEXTE : GRIS_TITRE, [x, y]);
      y += p.get_linesize();
      y = texteMultiligne(ctx, p, resumeStats(mode.stats.de(mode.cleStats(cle))), TEXTE_DOUX, [x + 12, y], rect.width - 48) + 6;
    }
    return y;
  };
}
