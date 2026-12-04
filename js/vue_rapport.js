// Onglet Session, vue [F] : rapport de fin de match (kickoffs).

import { LIGNE, ORANGE, PANNEAU, ROUGE, TEXTE, TEXTE_DOUX, VERT, Rect, draw, texte, texteMultiligne } from "./theme.js";
import { dateCourte } from "./vue_historique.js";
import { couleurScore, niv, nivAvance } from "./vue_session.js";
import { fx, sx } from "./outils.js";
import { tr, trf } from "./langue.js";

const COULEUR_RESULTAT = { Speedflip: VERT, "Speedflip partiel": ORANGE };

function heure(iso) {
  return iso ? dateCourte(iso).slice(-5) : "?";
}

export function dessiner(ctx, rect, conf, polices, r) {
  const sp = conf.speedflip, an = conf.analyse;
  const marge = 12;
  const moy = r.moyennes, comp = r.comparaison;

  const hTuile = Math.max(78, Math.trunc(rect.height * 0.14));
  const vs = comp && comp.score !== null && comp.score !== undefined ? trf("5 derniers : {s}", { s: fx(comp.score) }) : tr("premier match enregistré");
  const nSf = r.resultats.Speedflip ?? 0;
  const tuiles = [
    [tr("Kickoffs"), `${r.n}`, `${heure(r.debut)} → ${heure(r.fin)}`, TEXTE],
    [tr("Speedflips"), `${nSf}/${r.n}`, `${fx(r.taux_speedflip)} %`
      + (comp && comp.taux_speedflip !== null && comp.taux_speedflip !== undefined ? " " + trf("(avant : {p} %)", { p: fx(comp.taux_speedflip) }) : ""),
    r.taux_speedflip >= 60 ? VERT : r.taux_speedflip >= 30 ? ORANGE : ROUGE],
    [tr("Score moyen"), moy.score === null ? "—" : fx(moy.score), vs, moy.score === null ? TEXTE_DOUX : couleurScore(moy.score)],
    [tr("Cancel moyen"), moy.cancel === null ? "—" : `${fx(moy.cancel)} ms`, tr("temps après le 2e saut"), niv(moy.cancel, an.cancel_ideal_max_ms, an.cancel_limite_ms)],
    [tr("Avance du cancel"), moy.avance === null ? "—" : `${sx(moy.avance)} ms`, tr("négatif = anticipé"), nivAvance(moy.avance, conf)],
  ];
  const larg = (rect.width - marge * (tuiles.length - 1)) / tuiles.length;
  let tLib = Math.max(11, Math.trunc(hTuile * 0.16));
  while (tLib > 10 && Math.max(...tuiles.flatMap((tu) => [tu[0], tu[2]].map((s) => polices.get(tLib).size(s)[0]))) > larg - 20) tLib -= 1;
  const pLib = polices.get(tLib), pVal = polices.get(Math.max(20, Math.trunc(hTuile * 0.34)), true);
  tuiles.forEach(([lib, val, sous, coul], i) => {
    const t = new Rect(rect.left + i * (larg + marge), rect.top, larg, hTuile);
    draw.rect(ctx, PANNEAU, t, 0, 12);
    texte(ctx, pLib, lib, TEXTE_DOUX, [t.left + 12, t.top + 8]);
    texte(ctx, pVal, val, coul, [t.left + 12, t.centery + 2], "midleft");
    texte(ctx, pLib, sous, TEXTE_DOUX, [t.left + 12, t.bottom - 8], "bottomleft");
  });

  const haut = Math.trunc((rect.height - hTuile - 2 * marge) * 0.45);
  const milieu = new Rect(rect.left, rect.top + hTuile + marge, rect.width, haut);
  const res = new Rect(milieu.left, milieu.top, Math.trunc(milieu.width * 0.42), milieu.height);
  draw.rect(ctx, PANNEAU, res, 0, 12);
  const pTitre = polices.get(Math.max(15, Math.min(19, Math.floor(milieu.height / 12))), true);
  const p = polices.get(Math.max(12, Math.min(16, Math.floor(milieu.height / 15))));
  const ls = Math.trunc(p.get_linesize() * 1.35);
  let x = res.left + 16, y = res.top + 10;
  texte(ctx, pTitre, tr("Résultats probables"), TEXTE, [x, y]);
  y += pTitre.get_linesize() + 8;
  const noms = Object.keys(r.resultats);
  const lLib = (noms.length ? Math.max(...noms.map((nom) => p.size(tr(nom))[0])) : 0) + 14;
  const lBarre = Math.max(20, res.width - 32 - lLib - 30);
  for (const [nom, n] of Object.entries(r.resultats)) {
    if (y + ls > res.bottom) break;
    const coul = COULEUR_RESULTAT[nom] ?? ROUGE;
    texte(ctx, p, tr(nom), TEXTE_DOUX, [x, y]);
    const b = new Rect(x + lLib, y + 3, Math.max(4, Math.trunc((lBarre * n) / Math.max(1, r.n))), p.get_linesize() - 6);
    draw.rect(ctx, coul, b, 0, 4);
    texte(ctx, p, String(n), TEXTE, [b.right + 8, y]);
    y += ls;
  }
  texte(ctx, p, trf("Gauche : {g}  ·  droite : {d}", { g: r.cotes.gauche, d: r.cotes.droite }), TEXTE_DOUX, [x, res.bottom - 10], "bottomleft");

  const dfr = new Rect(res.right + marge, milieu.top, milieu.right - res.right - marge, milieu.height);
  draw.rect(ctx, PANNEAU, dfr, 0, 12);
  x = dfr.left + 16;
  y = dfr.top + 10;
  texte(ctx, pTitre, tr("À travailler en priorité"), TEXTE, [x, y]);
  y += pTitre.get_linesize() + 6;
  const d = r.defaut;
  if (!d) {
    y = texteMultiligne(ctx, polices.get(Math.max(16, Math.floor(milieu.height / 10)), true), tr("Rien à signaler : tous tes kickoffs sont excellents !"),
      VERT, [x, y], dfr.width - 32) + 6;
  } else {
    const pDef = polices.get(Math.max(16, Math.min(24, Math.floor(milieu.height / 9))), true);
    y = texteMultiligne(ctx, pDef, trf("{defaut} ({n} sur {total})", { defaut: tr(d.texte), n: d.n, total: r.n }), ORANGE, [x, y], dfr.width - 32) + 2;
    y = texteMultiligne(ctx, p, d.conseil.slice(0, 1).toUpperCase() + d.conseil.slice(1), TEXTE, [x, y], dfr.width - 32) + 8;
  }
  for (const [lib, f] of [[tr("Meilleur"), r.meilleur], [tr("Pire"), r.pire]]) {
    if (!f || y + 2 * p.get_linesize() > dfr.bottom) continue;
    texte(ctx, p, `${lib} : ` + trf("n° {n}", { n: f.numero }) + ` · ${f.score}`, couleurScore(f.score), [x, y]);
    y += p.get_linesize();
    y = texteMultiligne(ctx, p, f.verdict, TEXTE_DOUX, [x + 12, y], dfr.width - 44) + 4;
  }

  const bas = new Rect(rect.left, milieu.bottom + marge, rect.width, rect.bottom - milieu.bottom - marge);
  draw.rect(ctx, PANNEAU, bas, 0, 12);
  x = bas.left + 16;
  y = bas.top + 10;
  texte(ctx, pTitre, tr("Kickoffs du match"), TEXTE, [x, y]);
  texte(ctx, p, tr("[Entrée] les revoir · [F] nouveau rapport · [H] historique"), TEXTE_DOUX, [bas.right - 16, y + 3], "topright");
  y += pTitre.get_linesize() + 6;
  const cols = [["n°", 0.0], ["Heure", 0.06], ["Résultat", 0.15], ["Score", 0.33], ["Angle", 0.41], ["Cancel", 0.50], ["Avance", 0.60], ["Verdict", 0.70]];
  const largeur = bas.width - 32;
  for (const [lib, f] of cols) texte(ctx, p, tr(lib), TEXTE_DOUX, [x + largeur * f, y]);
  y += p.get_linesize() + 2;
  draw.line(ctx, LIGNE, [x, y - 2], [bas.right - 16, y - 2], 1);
  const lVerdict = largeur * 0.3;
  for (const k of r.kickoffs) {
    if (y + p.get_linesize() > bas.bottom - 6) {
      texte(ctx, p, "…", TEXTE_DOUX, [x, y - 4]);
      break;
    }
    let verdict = k.verdict;
    while (verdict && p.size(verdict)[0] > lVerdict) verdict = verdict.slice(0, -2);
    if (verdict !== k.verdict) verdict = verdict.trimEnd() + "…";
    const cellules = [
      [String(k.numero), TEXTE], [heure(k.date), TEXTE_DOUX],
      [tr(k.resultat), COULEUR_RESULTAT[k.resultat] ?? ROUGE],
      k.score === null ? ["—", TEXTE_DOUX] : [String(k.score), couleurScore(k.score)],
      k.angle === null ? ["—", TEXTE_DOUX]
        : [`${sx(k.angle)}°`, sp.angle_ideal_min <= Math.abs(k.angle) && Math.abs(k.angle) <= sp.angle_ideal_max ? VERT : ORANGE],
      k.cancel_ms === null ? ["—", TEXTE_DOUX] : [`${fx(k.cancel_ms)} ms`, niv(k.cancel_ms, an.cancel_ideal_max_ms, an.cancel_limite_ms)],
      k.avance_ms === null ? ["—", TEXTE_DOUX] : [`${sx(k.avance_ms)} ms`, nivAvance(k.avance_ms, conf)],
      [verdict, TEXTE_DOUX],
    ];
    cellules.forEach(([val, coul], i) => texte(ctx, p, val, coul, [x + largeur * cols[i][1], y]));
    y += p.get_linesize();
  }
}
