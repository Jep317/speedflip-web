// Onglet Session, vue [H] : historique des sessions enregistrées (comparaison dans le temps).

import { JAUNE, LIGNE, ORANGE, PANNEAU, ROUGE, TEXTE, TEXTE_DOUX, VERT, Rect, draw, texte } from "./theme.js";
import { couleurScore, graphe, niv, nivAvance } from "./vue_session.js";
import { fx, sx } from "./outils.js";
import { anglais, tr } from "./langue.js";

const MOIS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function dateCourte(iso) {
  const m = typeof iso === "string" && iso.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  if (!m) return iso || "?";
  return anglais() ? `${MOIS_EN[Number(m[2]) - 1]} ${m[3]}, ${m[4]}:${m[5]}` : `${m[3]}/${m[2]} ${m[4]}:${m[5]}`;
}

/** Tableau des sessions + courbes d'évolution. Renvoie [[rect de ligne, index]] pour les clics. */
export function dessiner(ctx, rect, conf, polices, sessions, selection, cheminCourant) {
  const sp = conf.speedflip, an = conf.analyse;
  const marge = 12;
  const hTab = Math.trunc((rect.height - marge) * 0.6);
  const tab = new Rect(rect.left, rect.top, rect.width, hTab);
  draw.rect(ctx, PANNEAU, tab, 0, 12);
  const pTitre = polices.get(Math.max(16, Math.min(20, Math.floor(tab.height / 18))), true);
  const p = polices.get(Math.max(12, Math.min(16, Math.floor(tab.height / 24))));
  const ls = Math.trunc(p.get_linesize() * 1.2);
  const x = tab.left + 16;
  let y = tab.top + 10;
  texte(ctx, pTitre, tr("Historique des sessions"), TEXTE, [x, y]);
  texte(ctx, p, tr("[↑/↓] choisir · [Entrée] revoir · [H] retour aux stats · glisse ici des .jsonl de l'appli Windows"), TEXTE_DOUX,
    [tab.right - 16, y + 4], "topright");
  y += pTitre.get_linesize() + 8;
  const colonnes = [["Date", 0.0, "topleft"], ["Tentatives", 0.30, "midtop"], ["Réussite", 0.43, "midtop"],
    ["Score", 0.55, "midtop"], ["|Angle|", 0.67, "midtop"], ["Cancel", 0.79, "midtop"], ["Avance", 0.91, "midtop"]];
  const largeur = tab.width - 32;
  const col = (f) => x + largeur * f;

  for (const [lib, f, ancre] of colonnes) texte(ctx, p, tr(lib), TEXTE_DOUX, [col(f), y], ancre);
  y += ls;
  draw.line(ctx, LIGNE, [x, y - 4], [tab.right - 16, y - 4], 1);
  const lignesRects = [];
  if (!sessions.length) {
    texte(ctx, p, tr("Aucune session enregistrée pour l'instant : chaque tentative est sauvegardée dans ce navigateur."), TEXTE_DOUX, [x, y]);
  } else {
    const place = Math.max(1, Math.floor((tab.bottom - 10 - y) / ls));
    const sel = selection === null ? sessions.length - 1 : selection;
    const debut = Math.max(0, Math.min(sessions.length - place, sel - Math.floor(place / 2)));
    for (let i = debut; i < Math.min(sessions.length, debut + place); i++) {
      const s = sessions[i];
      const r = new Rect(x - 6, y - 2, tab.width - 20, ls);
      if (i === sel) {
        draw.rect(ctx, [48, 52, 66], r, 0, 6);
        draw.rect(ctx, JAUNE, r, 1, 6);
      }
      lignesRects.push([r, i]);
      const nom = dateCourte(s.debut) + (s.chemin === cheminCourant ? "  (" + tr("en cours") + ")" : "");
      const valeurs = [
        [nom, TEXTE],
        [String(s.n), TEXTE],
        [`${fx(s.taux)} %`, s.taux >= 70 ? VERT : s.taux >= 40 ? ORANGE : ROUGE],
        [fx(s.score), couleurScore(s.score)],
        s.angle === null ? ["—", TEXTE_DOUX] : [`${fx(s.angle)}°`, sp.angle_ideal_min <= s.angle && s.angle <= sp.angle_ideal_max ? VERT : ORANGE],
        s.cancel === null ? ["—", TEXTE_DOUX] : [`${fx(s.cancel)} ms`, niv(s.cancel, an.cancel_ideal_max_ms, an.cancel_limite_ms)],
        s.avance === null ? ["—", TEXTE_DOUX] : [`${sx(s.avance)} ms`, nivAvance(s.avance, conf)],
      ];
      valeurs.forEach(([val, coul], k) => texte(ctx, p, val, coul, [col(colonnes[k][1]), y], colonnes[k][2]));
      y += ls;
    }
  }

  const bas = new Rect(rect.left, tab.bottom + marge, rect.width, rect.bottom - tab.bottom - marge);
  const l3 = (bas.width - 2 * marge) / 3;
  const derniers = sessions.slice(-30);
  const seuil = conf.session.seuil_reussite;
  graphe(ctx, new Rect(bas.left, bas.top, l3, bas.height), polices, "Score moyen",
    derniers.map((s) => [s.score, couleurScore(s.score)]), 0, 100, [seuil, 100]);
  graphe(ctx, new Rect(bas.left + l3 + marge, bas.top, l3, bas.height), polices, "Réussite (%)",
    derniers.map((s) => [s.taux, s.taux >= 70 ? VERT : s.taux >= 40 ? ORANGE : ROUGE]), 0, 100, [70, 100]);
  graphe(ctx, new Rect(bas.left + 2 * (l3 + marge), bas.top, l3, bas.height), polices, "Avance du cancel (ms)",
    derniers.map((s) => [s.avance, nivAvance(s.avance, conf)]), -80, 80, [an.avance_bon_min_ms, 80]);
  return lignesRects;
}
