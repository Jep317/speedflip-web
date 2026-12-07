// Panneau de droite : manette, touches en direct, score + verdict + mesures, liste.

import { BON, CRITERES, INFO, MAUVAIS, MESSAGE_PRE_BAS, MOYEN, courbe } from "./analyse.js";
import { DOUBLE_SAUT, EN_COURS, FLIP } from "./detection.js";
import { BLEU, FOND, JAUNE, LIGNE, ORANGE, PANNEAU, ROUGE, TEXTE, TEXTE_DOUX, VERT, Rect, css, draw, pastille, texte, texteMultiligne } from "./theme.js";
import { fx, sx } from "./outils.js";
import { tr, trf } from "./langue.js";

export const COULEUR_NIVEAU = { [BON]: VERT, [MOYEN]: ORANGE, [MAUVAIS]: ROUGE, [INFO]: TEXTE };
const GRIS_IGNORE = [95, 100, 115];
const COURT = { "Speedflip partiel": "partiel", "Flip diagonal": "diagonal" };

/** Zones cliquables du dernier dessin : [Rect, action, donnée]
 * (« details », « style:liste », « style:tuiles », « pastille » + tentative). */
export const clics = [];

/** Fourni par l'application avant chaque dessin : pastilles des dernières tentatives (la
 * montrée est entourée) et fenêtre des détails ouverte ou non. */
export const etat = { pastilles: [], choisie: null, details: false, match: false, ecartee: null };

/** pied : lignes de raccourcis en bas du panneau (false quand la barre HTML les remplace). */
export const options = { pied: true };

export function couleurScore(score) {
  return score >= 80 ? VERT : score >= 50 ? ORANGE : ROUGE;
}

export function dessiner(ctx, rect, info, polices, conf, dernier, tentative, analyse, historique, vueBrute,
  echBrut, pleinEcran, intervalleMs, modeMatch, assignation = null, contenu = null) {
  clics.length = 0;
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
    y = dessinerTentative(ctx, rect, x, y, tentative, analyse, polices, pTitre, p, conf);
    // Les pastilles remplacent la liste des tentatives ; la liste reste tant qu'il n'y en a pas.
    const hPied = !options.pied ? 8 : 5 * polices.get(Math.max(12, Math.floor(rect.height / 54))).get_linesize() + 14;
    if (!etat.pastilles.length) liste(ctx, rect, x, y, historique, pTitre, p, modeMatch, rect.bottom - hPied);
    if (etat.details && analyse !== null) fenetreDetails(ctx, rect, tentative, analyse, polices, pTitre, p);
  }

  if (!options.pied) return;
  const pe = pleinEcran ? tr("oui") : tr("non");
  const pPied = polices.get(Math.max(12, Math.floor(rect.height / 54)));
  let yb = rect.bottom - 8;
  for (const ligne of [trf("[T] plein écran : {etat}  ·  [V] réglages  ·  [L] langue", { etat: pe }),
    tr("[←/→] revoir  ·  [H] sessions  ·  [F] fin de match  ·  [P] image"),
    tr("[K] 3-2-1-GO  ·  [R] ralenti (←/→ pas à pas)  ·  [O] objectif"),
    tr("[Espace] direct  ·  [C] touches  ·  [D] vue brute  ·  [M] match"),
    tr("[Tab] ou Back : onglet suivant  ·  [N] nouvelle série  ·  [G] fantôme")]) {
    yb = texte(ctx, pPied, ligne, TEXTE_DOUX, [x, yb], "bottomleft").top;
  }
}

function dessinerTentative(ctx, rect, x, y, t, analyse, polices, pTitre, p, conf) {
  const ls = p.get_linesize();
  const largeur = rect.width - 36;
  if (t === null) {
    texte(ctx, pTitre, tr("Dernière tentative"), TEXTE, [x, y]);
    y += pTitre.get_linesize();
    y = texteMultiligne(ctx, p, tr("Fais un 1er saut puis un 2e saut avec le stick en diagonale."), TEXTE_DOUX, [x, y], largeur) + 10;
    if (etat.match) {
      // en match, rien ne s'affiche tant qu'aucun speedflip (avec boost) ne compte : le dire
      y = texteMultiligne(ctx, p, tr("Mode Match : seuls les essais de speedflip comptent (boost tenu au "
        + "1er saut, 2e saut rapide vers l'avant, cancel). Pour t'entraîner sans le jeu, clique sur "
        + "Entraînement (ou [M])."), JAUNE, [x, y], largeur) + 6;
      if (etat.ecartee) {
        y = texteMultiligne(ctx, p, trf("Dernier essai écarté : {raison}.", { raison: etat.ecartee }), ORANGE, [x, y], largeur) + 10;
      }
    }
    return y;
  }

  let r = texte(ctx, pTitre, trf("Tentative n° {n}", { n: t.numero }), TEXTE, [x, y]);
  if (t.kickoff) pastille(ctx, p, tr("kickoff"), true, JAUNE, [r.right + 10, r.top + 3]);
  if (analyse !== null) choixPresentation(ctx, rect.right - 18, y + 2, Math.max(20, pTitre.get_linesize() - 6), conf.affichage.panneau_tentative === "tuiles" ? "tuiles" : "liste");
  y += pTitre.get_linesize() + 2;
  y = dessinerPastilles(ctx, polices.get(Math.max(12, Math.floor(rect.height / 50)), true), x, y, largeur);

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
  // Le verdict détaillé est déjà sous la jauge du critère : ici, seulement lequel corriger d'abord.
  const principal = analyse.detail.find((d) => d.conseil === analyse.verdict && !d.cle.startsWith("avert"));
  const verdict = principal ? trf("À corriger d'abord : {nom}", { nom: nomCritere(principal) }) : analyse.verdict;
  const yv = texteMultiligne(ctx, pVerdict, verdict, COULEUR_NIVEAU[analyse.niveau_verdict], [xv, y + 6], rect.right - 18 - xv);
  y = Math.max(rs.bottom, yv) + 6;
  if (analyse.resultat) {
    r = texte(ctx, p, tr("Résultat probable :"), TEXTE_DOUX, [x, y + 4]);
    pastille(ctx, p, tr(analyse.resultat), true, COULEUR_NIVEAU[analyse.niveau_resultat], [r.right + 8, y]);
    y += ls + 14;
  }
  y = (conf.affichage.panneau_tentative === "tuiles" ? dessinerTuiles : dessinerListe)(ctx, analyse, t, polices, p, x, y, largeur, rect.bottom - 24 - polices.get(Math.max(12, Math.floor(rect.height / 52))).get_linesize(), conf);

  // Mesures détaillées : dans une fenêtre par-dessus le panneau (bouton, ou [Échap] pour la fermer).
  const pBtn = polices.get(Math.max(12, Math.floor(rect.height / 52)));
  const rb = new Rect(x, y + 4, largeur, pBtn.get_linesize() + 10);
  if (rb.bottom < rect.bottom - 8) {
    draw.rect(ctx, LIGNE, rb, 1, 8);
    texte(ctx, pBtn, tr("Afficher les détails ▾"), TEXTE_DOUX, rb.center, "center");
    clics.push([rb, "details"]);
    y = rb.bottom + 8;
  }
  return y + 10;
}

// ---------------------------------------------------------------------------
// Jauges des critères : réussite 0..100 %, verte quand c'est bon, et la correction en quelques mots.

const NOMS_COURTS = {
  angle: "Angle", cancel: "Cancel", delai: "Délai sauts", avance: "Cancel anticipé", boost: "Boost", air_roll: "Air roll",
  saut1: "Appui 1er saut", reaction: "Réaction au GO", accel: "Accélérateur", vitesse: "Stick au 2e appui", cancel_cote: "Côté du cancel",
};
const OK_COURT = {
  angle: "Dans la zone", cancel: "Rapide et franc", delai: "Bon rythme",
  saut1: "Saut bas et rapide", reaction: "Départ rapide", accel: "Tenu au départ", vitesse: "Stick posé",
  avance: "Cancel après l'appui", boost: "Tenu tout le flip", air_roll: "Au bon moment",
};

const estBon = (d) => d.niveau === BON || d.niveau === INFO;
const nomCritere = (d) => (d.cle in NOMS_COURTS ? tr(NOMS_COURTS[d.cle]) : d.libelle);

/** Valeur mesurée, en quelques caractères, à côté du nom du critère. */
export function valeurCourte(cle, a, t, conf = null) {
  if (typeof cle === "object") return cle.valeur;   // jauge d'info : valeur déjà prête
  const v = a.v;
  const msTxt = (x) => (x === null || x === undefined ? "—" : `${fx(x)} ms`);
  if (cle === "angle") return t.type === FLIP ? `${sx(t.angle2)}°` : tr("double saut");
  if (cle === "cancel") return msTxt(v.cancel_ms);
  if (cle === "delai") return msTxt(v.delai_sauts_ms);
  // Avance du cancel bonne mais stick encore en mouvement, quand la vitesse compte : c'est elle qui coûte des points.
  const avanceOk = v.avance_cancel_ms === null || v.avance_cancel_ms === undefined || conf === null
    || v.avance_cancel_ms >= conf.analyse.avance_bon_min_ms;
  if (cle === "avance" && avanceOk && v.stick_stable === false && conf !== null && conf.score.part_vitesse > 0) return `${fx(v.vitesse_2e_saut, 1)}/s`;
  if (cle === "avance") return v.avance_cancel_ms === null || v.avance_cancel_ms === undefined ? "—" : `${sx(v.avance_cancel_ms)} ms`;
  if (cle === "boost") return `${fx(v.boost_pourcentage)} %`;
  if (cle === "air_roll") return v.air_roll_debut_ms === null || v.air_roll_debut_ms === undefined ? tr("pas tenu") : msTxt(v.air_roll_duree_ms);
  return "";
}

/** Correction courte d'un avertissement (le message complet reste dans le verdict et les détails). */
function avertCourt(d) {
  return d.court === tr(MESSAGE_PRE_BAS) ? tr("Pré-orientation trop basse : garde le stick plus à l'horizontale") : d.court;
}

/** Coupe un texte en lignes de `largeur` px au plus ; `max` lignes, la dernière finit par « … ». */
function couper(p, chaine, largeur, max = 99) {
  const lignes = [];
  let ligne = "";
  for (const mot of String(chaine).split(/\s+/).filter(Boolean)) {
    const essai = `${ligne} ${mot}`.trim();
    if (p.size(essai)[0] > largeur && ligne) {
      lignes.push(ligne);
      ligne = mot;
    } else ligne = essai;
  }
  if (ligne) lignes.push(ligne);
  if (lignes.length > max) {
    lignes.length = max;
    let der = lignes[max - 1];
    while (der && p.size(der + "…")[0] > largeur) der = der.slice(0, -1);
    lignes[max - 1] = der.trimEnd() + "…";
  }
  return lignes;
}

function barre(ctx, rect, sous, coul) {
  draw.rect(ctx, LIGNE, rect, 0, Math.floor(rect.height / 2));
  const w = Math.max(rect.height, Math.trunc(rect.width * Math.max(0, Math.min(1, sous ?? 0))));
  draw.rect(ctx, coul, new Rect(rect.left, rect.top, w, rect.height), 0, Math.floor(rect.height / 2));
}

/** Jauges du panneau choisies dans Paramètres › Affichage ([affichage] jauges_panneau).
 * Critères du score : dans un ordre fixe, du plus important au moins important (poids
 * [score] poids_*, puis l'ordre de CRITERES). Un critère décoché reparaît s'il est celui à
 * corriger d'abord. Viennent ensuite les jauges d'info cochées (aucun point). */
export const JAUGES_PAR_DEFAUT = ["angle", "cancel", "delai", "boost", "air_roll"];

function ordreFixe(analyse, conf, t) {
  const choix = Array.isArray(conf.affichage.jauges_panneau) ? conf.affichage.jauges_panneau : JAUGES_PAR_DEFAUT;
  const poids = (d) => Number(conf.score["poids_" + d.cle] ?? 0);
  const crit = analyse.detail.filter((d) => !d.cle.startsWith("avert"));
  const principal = crit.filter((d) => !estBon(d) && d.points >= 0.5).sort((a, b) => b.points - a.points)[0] ?? null;
  const scores = crit.filter((d) => choix.includes(d.cle) || d === principal)
    .sort((a, b) => poids(b) - poids(a) || CRITERES.indexOf(a.cle) - CRITERES.indexOf(b.cle));
  const infos = JAUGES_INFO.filter(([cle]) => choix.includes(cle)).map(([, faire]) => faire(analyse.v, conf, t)).filter(Boolean);
  return [...scores, ...infos];
}

/** Jauge d'info : comme un critère, mais ne coûte aucun point (valeur et correction données ici). */
function info(cle, niveau, sous, valeur, court) {
  return { cle, niveau, sous, points: 0, court, valeur, info: true };
}
const niv3 = (x, bon, limite) => (x <= bon ? BON : x <= limite ? MOYEN : MAUVAIS);
const JAUGES_INFO = [
  ["saut1", (v, conf) => {
    const d = v.duree_saut1_ms, an = conf.analyse;
    if (d === null || d === undefined) return null;
    return info("saut1", niv3(d, an.saut1_ideal_max_ms, an.saut1_limite_ms),
      courbe([[an.saut1_ideal_max_ms, 100], [an.saut1_limite_ms, 40], [an.saut1_limite_ms * 1.5, 0]], d), `${fx(d)} ms`,
      tr("Appui long : relâche le 1er saut plus vite (saut plus bas)"));
  }],
  ["reaction", (v, conf) => {
    const r = v.reaction_ms, en = conf.entrainement;
    if (r === null || r === undefined) return null;
    return info("reaction", niv3(r, en.reaction_bon_ms, en.reaction_limite_ms),
      courbe([[en.reaction_bon_ms, 100], [en.reaction_limite_ms, 40], [en.reaction_limite_ms * 1.5, 0]], r), `${fx(r)} ms`,
      tr("Réaction lente au GO : pars plus vite"));
  }],
  ["accel", (v) => info("accel", v.accel_depart ? BON : MOYEN, v.accel_depart ? 1 : 0.5, v.accel_depart ? tr("oui") : tr("non"),
    tr("Accélérateur pas tenu au départ"))],
  ["vitesse", (v, conf, t) => {
    if (!t || t.t2 === null || v.vitesse_2e_saut === undefined) return null;
    const an = conf.analyse, x = v.vitesse_2e_saut;
    return info("vitesse", niv3(x, an.vitesse_stable_max, an.vitesse_mouvement_min), courbe(conf.score.courbe_vitesse, x),
      `${fx(x, 1)}/s`, tr("Stick encore en mouvement au 2e appui"));
  }],
  ["cancel_cote", (v) => {
    const libelles = { plein_bas: "plein bas", meme_cote: "même côté que le flip", inverse: "côté inverse" };
    if (!v.cancel_cote) return null;
    return info("cancel_cote", INFO, 1, tr(libelles[v.cancel_cote]), "");
  }],
];

/** A · Liste : une ligne par critère, toujours dans le même ordre ; les réussis plus compacts. */
function dessinerListe(ctx, analyse, t, polices, p, x, y, largeur, bas, conf) {
  const ls = p.get_linesize();
  const pNom = polices.get(p.taille ?? Math.max(13, ls - 5), true);
  const pConseil = polices.get(Math.max(12, Math.round((p.taille ?? 14) * 0.92)));
  const crit = ordreFixe(analyse, conf, t);
  const averts = analyse.detail.filter((d) => d.cle.startsWith("avert"));
  const hBarre = Math.max(10, Math.round(ls * 0.6));
  const ligneAcorriger = (d) => {
    const coul = COULEUR_NIVEAU[d.niveau] ?? TEXTE;
    draw.line(ctx, [38, 42, 53], [x, y], [x + largeur, y], 1);
    y += 5;
    texte(ctx, pNom, nomCritere(d), TEXTE, [x, y]);
    const pts = d.info ? ` · ${tr("info")}` : d.points >= 0.5 ? ` · −${fx(d.points)} ${tr("pts")}` : "";
    texte(ctx, p, valeurCourte(d.info ? d : d.cle, analyse, t, conf) + pts, coul, [x + largeur, y], "topright");
    y += ls + 2;
    barre(ctx, new Rect(x, y, largeur, hBarre), d.sous, coul);
    y += hBarre + 4;
    for (const l of couper(pConseil, d.court, largeur, 2)) {
      texte(ctx, pConseil, l, TEXTE, [x, y]);
      y += pConseil.get_linesize();
    }
    y += 4;
  };
  const ligneOk = (d) => {
    draw.line(ctx, [38, 42, 53], [x, y], [x + largeur, y], 1);
    y += 4;
    const r = texte(ctx, p, "✓", VERT, [x, y]);
    texte(ctx, p, nomCritere(d), TEXTE_DOUX, [r.right + 6, y]);
    texte(ctx, p, valeurCourte(d.info ? d : d.cle, analyse, t, conf), d.niveau === INFO ? TEXTE_DOUX : VERT, [x + largeur, y], "topright");
    y += ls + 1;
    const hOk = Math.max(6, Math.round(hBarre * 0.6));
    barre(ctx, new Rect(x, y, largeur, hOk), d.niveau === INFO ? 1 : d.sous, d.niveau === INFO ? TEXTE_DOUX : VERT);
    y += hOk + 5;
  };
  for (const d of crit) {
    if (y + (estBon(d) ? ls + 12 : 2 * ls + hBarre + 2 * pConseil.get_linesize()) > bas) return y;   // la ligne ne tient plus
    if (estBon(d)) ligneOk(d);
    else ligneAcorriger(d);
  }
  y = dessinerAverts(ctx, averts, pConseil, x, y + 4, largeur, bas);
  return y;
}

function dessinerAverts(ctx, averts, p, x, y, largeur, bas) {
  for (const d of averts) {
    if (y > bas) break;
    const pts = d.points >= 0.5 ? `  (−${fx(d.points)})` : "";
    const lignes = couper(p, "⚠ " + avertCourt(d) + pts, largeur - 20, 2);
    const h = lignes.length * p.get_linesize() + 10;
    draw.rect(ctx, [43, 36, 23], new Rect(x, y, largeur, h), 0, 8);
    let yy = y + 5;
    for (const l of lignes) {
      texte(ctx, p, l, ORANGE, [x + 10, yy]);
      yy += p.get_linesize();
    }
    y += h + 6;
  }
  return y;
}

function anneau(ctx, centre, r, sous, coul, police) {
  const ep = Math.max(4, Math.round(r / 4));
  draw.circle(ctx, LIGNE, centre, r, ep);
  const f = Math.max(0, Math.min(1, sous ?? 0));
  if (f > 0) {
    ctx.beginPath();
    ctx.strokeStyle = css(coul);
    ctx.lineWidth = ep;
    ctx.lineCap = "round";
    ctx.arc(centre[0], centre[1], r - ep / 2, -Math.PI / 2, -Math.PI / 2 + Math.max(0.05, f) * 2 * Math.PI);
    ctx.stroke();
    ctx.lineCap = "butt";
  }
  texte(ctx, police, `${Math.round(f * 100)}%`, coul, centre, "center");
}

/** B · Tuiles : un cadran rond par critère, en grille de 2 colonnes ; le pire est entouré. */
function dessinerTuiles(ctx, analyse, t, polices, p, x, y, largeur, bas, conf) {
  const ls = p.get_linesize();
  const pNom = polices.get(p.taille ?? Math.max(13, ls - 5), true);
  const pPetit = polices.get(Math.max(11, Math.round((p.taille ?? 14) * 0.85)));
  const pPct = polices.get(Math.max(9, Math.round((p.taille ?? 14) * 0.6)), true);
  const crit = ordreFixe(analyse, conf, t);
  const averts = analyse.detail.filter((d) => d.cle.startsWith("avert"));
  const pire = crit.filter((d) => !estBon(d) && d.points >= 0.5).sort((a, b) => b.points - a.points)[0] ?? null;
  const gap = 8;
  const lt = Math.floor((largeur - gap) / 2);
  const r = Math.max(20, Math.round(ls * 1.25));
  const hTuile = Math.max(2 * r, 2 * ls) + 2 * pPetit.get_linesize() + 22;
  crit.forEach((d, i) => {
    const tx = x + (i % 2) * (lt + gap);
    const ty = y + Math.floor(i / 2) * (hTuile + gap);
    if (ty + hTuile > bas) return;
    const coul = COULEUR_NIVEAU[d.niveau] ?? TEXTE;
    const rt = new Rect(tx, ty, lt, hTuile);
    draw.rect(ctx, [32, 36, 47], rt, 0, 10);
    if (d === pire) draw.rect(ctx, coul, rt, 2, 10);
    const c = [tx + 10 + r, ty + 8 + r];
    anneau(ctx, c, r, d.niveau === INFO ? 1 : d.sous, d.niveau === INFO ? TEXTE_DOUX : coul, pPct);
    const xt = c[0] + r + 10;
    texte(ctx, pNom, nomCritere(d), TEXTE, [xt, ty + 8]);
    const pts = d.info ? ` · ${tr("info")}` : d.points >= 0.5 ? ` · −${fx(d.points)}` : "";
    texte(ctx, pPetit, valeurCourte(d.info ? d : d.cle, analyse, t, conf) + pts, d.niveau === INFO ? TEXTE_DOUX : coul, [xt, ty + 10 + ls]);
    const conseil = d.niveau === BON ? tr(OK_COURT[d.cle] ?? "") : d.court;
    let yy = ty + 14 + 2 * r;
    for (const l of couper(pPetit, conseil, lt - 20, 2)) {
      texte(ctx, pPetit, l, estBon(d) ? TEXTE_DOUX : TEXTE, [tx + 10, yy]);
      yy += pPetit.get_linesize();
    }
  });
  const rangees = Math.min(Math.ceil(crit.length / 2), Math.max(0, Math.floor((bas - y + gap) / (hTuile + gap))));
  y += rangees * (hTuile + gap) + 2;
  return dessinerAverts(ctx, averts, pPetit, x, y, largeur, bas);
}

/** Dernières tentatives en pastilles de couleur (note) ; clic = revoir celle-là. */
function dessinerPastilles(ctx, p, x, y, largeur) {
  const liste = etat.pastilles;
  if (!liste.length) return y;
  const h = p.get_linesize() + 6, gap = 5;
  const w = Math.max(34, p.size("100")[0] + 12);
  const n = Math.max(1, Math.floor((largeur + gap) / (w + gap)));
  const i = liste.indexOf(etat.choisie);
  let debut = Math.max(0, liste.length - n);
  if (i >= 0 && i < debut) debut = Math.max(0, i - Math.floor(n / 2));
  liste.slice(debut, debut + n).forEach((t, k) => {
    const r = new Rect(x + k * (w + gap), y, w, h);
    const a = t.analyse;
    const coul = t.type === DOUBLE_SAUT ? ROUGE : couleurScore(a.score);
    draw.rect(ctx, coul, r, 0, 6);
    if (t === etat.choisie) draw.rect(ctx, TEXTE, new Rect(r.left - 2, r.top - 2, r.width + 4, r.height + 4), 2, 8);
    texte(ctx, p, String(a.score), FOND, r.center, "center");
    clics.push([r, "pastille", t]);
  });
  return y + h + 8;
}

/** Fenêtre des mesures détaillées, par-dessus le panneau. */
function fenetreDetails(ctx, rect, t, analyse, polices, pTitre, p) {
  draw.rect(ctx, [16, 18, 24], rect, 0, 12);
  const x = rect.left + 18, ls = p.get_linesize();
  let y = rect.top + 14;
  texte(ctx, pTitre, trf("Détails · tentative n° {n}", { n: t.numero }), TEXTE, [x, y]);
  const pBtn = polices.get(Math.max(12, Math.floor(rect.height / 52)));
  const lib = tr("Fermer ✕");
  const rb = new Rect(rect.right - 18 - pBtn.size(lib)[0] - 20, y, pBtn.size(lib)[0] + 20, pBtn.get_linesize() + 10);
  draw.rect(ctx, LIGNE, rb, 1, 8);
  texte(ctx, pBtn, lib, TEXTE_DOUX, rb.center, "center");
  clics.length = 0;   // la fenêtre couvre le panneau : seul son bouton répond
  clics.push([rb, "details"]);
  y += Math.max(pTitre.get_linesize(), rb.height) + 10;
  const largeur = rect.width - 36;
  for (const m of analyse.mesures) {
    if (y > rect.bottom - ls - 8) break;
    texte(ctx, p, m.libelle, TEXTE_DOUX, [x, y]);
    if (p.size(m.libelle)[0] + p.size(m.valeur)[0] + 16 > largeur) y += ls;
    texte(ctx, p, m.valeur, COULEUR_NIVEAU[m.niveau], [rect.right - 18, y], "topright");
    y += ls + 2;
  }
  for (const a of analyse.avertissements) {
    if (y > rect.bottom - 2 * ls) break;
    y = texteMultiligne(ctx, p, "⚠ " + a, ORANGE, [x, y + 4], largeur);
  }
}

/** Deux petites icônes (liste / tuiles) en haut à droite du panneau. */
function choixPresentation(ctx, droite, haut, taille, style) {
  const c = taille;
  [["tuiles", droite - c], ["liste", droite - 2 * c - 4]].forEach(([nom, gx]) => {
    const r = new Rect(gx, haut, c, c);
    const actif = style === nom;
    draw.rect(ctx, actif ? LIGNE : [32, 36, 47], r, 0, 6);
    const coul = actif ? TEXTE : TEXTE_DOUX;
    const m = Math.round(c * 0.25), w = c - 2 * m;
    if (nom === "liste") {
      for (let i = 0; i < 3; i++) draw.rect(ctx, coul, new Rect(r.left + m, r.top + m + Math.round((i * (w - 2)) / 2), w, 2));
    } else {
      const s = Math.floor((w - 2) / 2);
      for (let i = 0; i < 4; i++) draw.rect(ctx, coul, new Rect(r.left + m + (i % 2) * (s + 2), r.top + m + Math.floor(i / 2) * (s + 2), s, s), 0, 1);
    }
    clics.push([r, "style:" + nom]);
  });
}

function liste(ctx, rect, x, y, historique, pTitre, p, modeMatch, bas = null) {
  if (y + pTitre.get_linesize() + p.get_linesize() > (bas === null ? rect.bottom - 76 : bas)) return;   // plus de place (détails ouverts)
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
