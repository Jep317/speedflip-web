// Visite guidée de l'onglet Tentative : une infobulle par panneau, le reste de l'écran
// assombri (projecteur). Elle suit la présentation, une seule fois (voir aide.js).
//
// Navigation : →/[Entrée]/[Espace] ou A (ou la touche Saut) = suivant, ← = précédent,
// stick gauche à gauche / à droite, [Échap] = fermer. À la souris : boutons de la bulle et
// « Ne plus afficher l'aide » (désactive toute l'aide, réactivable dans Paramètres › Aide).

import { JAUNE, LIGNE, TEXTE, TEXTE_DOUX, Rect, draw, texte, texteMultiligne } from "./theme.js";
import { tr, trf } from "./langue.js";
import { NavManette, bouton, nbLignes } from "./ecran_presentation.js";

// cible : nom de la zone fournie par l'application ("barre" = barre HTML au-dessus du canvas)
export const ETAPES = [
  { cible: "cercle", titre: "Le cercle du stick", texte: "Ton stick gauche, en direct. Pendant un essai, la trace jaune va du 1er au 2e saut, la rose montre le cancel. L'étoile marque le départ du flip : vise les zones vertes (11 h ou 1 h)." },
  { cible: "jauges", titre: "La jauge de cancel", texte: "Elle monte pendant le flip, jusqu'à ce que tu tires le stick vers le bas. Reste dans le vert : moins de {ms} après le 2e saut. Dessous, la petite barre montre le délai entre tes deux sauts." },
  { cible: "panneau", titre: "Score et conseil", texte: "Après chaque tentative : une note sur 100, le résultat probable et une phrase avec le défaut qui coûte le plus de points. Corrige celui-là d'abord." },
  { cible: "chrono", titre: "La chronologie", texte: "Le temps de la tentative, de gauche à droite (0 = 1er saut). Barres : saut, boost, air roll. Courbes : position du stick. Les repères montrent le 2e saut et le cancel." },
  { cible: "barre", titre: "Les boutons du haut", texte: "Ralenti pour revoir un essai, 3-2-1-GO pour les kickoffs. Onglet Session : tes statistiques. Onglet Exercices : 4 jeux pour corriger un défaut. La roue dentée ouvre les Paramètres, où tu peux réactiver cette aide." },
];

export class Visite {
  constructor(conf, assignation = null, repos = null) {
    this.conf = conf;
    this.etape = 0;
    this.termine = false;
    this.ne_plus_afficher = false;
    this.nav = new NavManette(conf, assignation, repos);
    this._zones = {};
  }

  get cible() {
    return ETAPES[this.etape].cible;
  }

  suivant() {
    if (this.etape >= ETAPES.length - 1) this.termine = true;
    else this.etape += 1;
  }

  precedent() {
    this.etape = Math.max(0, this.etape - 1);
  }

  traiter(ech) {
    if (this.termine) return;
    const r = this.nav.traiter(ech);
    if (r === "valider" || r === 1) this.suivant();
    else if (r === -1) this.precedent();
  }

  /** Renvoie true si la touche est utilisée (toutes le sont pendant la visite). */
  touche(key) {
    if (key === "arrowleft" || key === "arrowup") this.precedent();
    else if (key === "arrowright" || key === "arrowdown" || key === "enter" || key === " ") this.suivant();
    else if (key === "escape") this.termine = true;
    return true;
  }

  clic(pos) {
    const z = this._zones;
    if (z.ne_plus?.collidepoint(pos)) {
      this.ne_plus_afficher = true;
      this.termine = true;
    } else if (z.fermer?.collidepoint(pos)) this.termine = true;
    else if (z.precedent?.collidepoint(pos)) this.precedent();
    else if (z.suivant?.collidepoint(pos)) this.suivant();
  }

  /** `zones` : Rect de chaque panneau (cercle, jauges, panneau, chrono), mesurés au dernier dessin. */
  dessiner(ctx, polices, l, h, zones, souris = [-1, -1]) {
    const et = ETAPES[this.etape];
    let cible = et.cible === "barre" ? null : zones[et.cible] || null;
    // projecteur : tout assombri sauf la cible
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, l, h);
    if (cible) {
      const c = cible.inflate(8, 8);
      ctx.roundRect(c.x, c.y, c.w, c.h, 12);
    }
    ctx.fillStyle = "rgba(8,10,14,0.78)";
    ctx.fill("evenodd");
    ctx.restore();
    if (cible) draw.rect(ctx, JAUNE, cible.inflate(8, 8), 2, 12);

    // bulle
    const pTag = polices.get(12, true), pTitre = polices.get(18, true), pTxt = polices.get(14), pB = polices.get(13, true);
    const pLien = polices.get(13), pAide = polices.get(12);
    const lb = 420, pad = 18;
    const corps = trf(et.texte, { ms: `${this.conf.analyse.cancel_ideal_max_ms} ms` });
    const hb = pad + pTag.get_linesize() + 6 + pTitre.get_linesize() + 8
      + nbLignes(corps, pTxt, lb - 2 * pad) * pTxt.get_linesize() + 14 + 1 + 12 + pB.get_linesize() + 12 + 8 + pAide.get_linesize() + pad - 6;
    let bx, by, fleche = null;
    if (cible === null) {
      bx = Math.floor(l / 2 - lb / 2);
      by = 24;
      fleche = ["haut", bx + lb / 2];
    } else if (cible.right + 24 + lb <= l - 8) {
      bx = cible.right + 24;
      by = Math.max(8, Math.min(h - hb - 8, cible.top + 30));
      fleche = ["gauche", by + 32];
    } else if (cible.left - 24 - lb >= 8) {
      bx = cible.left - 24 - lb;
      by = Math.max(8, Math.min(h - hb - 8, cible.top + 30));
      fleche = ["droite", by + 32];
    } else if (cible.top - 24 - hb >= 8) {
      bx = Math.max(8, Math.min(l - lb - 8, cible.centerx - lb / 2));
      by = cible.top - 24 - hb;
      fleche = ["bas", Math.max(bx + 24, Math.min(bx + lb - 24, cible.centerx))];
    } else {
      bx = Math.max(8, Math.min(l - lb - 8, cible.centerx - lb / 2));
      by = Math.max(8, cible.centery - hb / 2);
    }
    const bulle = new Rect(bx, by, lb, hb);
    draw.rect(ctx, [26, 29, 38], bulle, 0, 12);
    draw.rect(ctx, LIGNE, bulle, 1, 12);
    if (fleche) {
      const [cote, v] = fleche;
      const pts = cote === "gauche" ? [[bulle.left + 1, v - 9], [bulle.left - 10, v], [bulle.left + 1, v + 9]]
        : cote === "droite" ? [[bulle.right - 1, v - 9], [bulle.right + 10, v], [bulle.right - 1, v + 9]]
          : cote === "haut" ? [[v - 9, bulle.top + 1], [v, bulle.top - 10], [v + 9, bulle.top + 1]]
            : [[v - 9, bulle.bottom - 1], [v, bulle.bottom + 10], [v + 9, bulle.bottom - 1]];
      draw.polygon(ctx, [26, 29, 38], pts);
      draw.lines(ctx, LIGNE, false, pts, 1);
    }
    let y = bulle.top + pad;
    texte(ctx, pTag, trf("ÉTAPE {n} SUR {total}", { n: this.etape + 1, total: ETAPES.length }), JAUNE, [bulle.left + pad, y]);
    const z = {};
    // fermer (croix)
    z.fermer = new Rect(bulle.right - pad - 20, y - 4, 24, 24);
    const fc = z.fermer.center, survolF = z.fermer.collidepoint(souris);
    draw.line(ctx, survolF ? TEXTE : TEXTE_DOUX, [fc[0] - 6, fc[1] - 6], [fc[0] + 6, fc[1] + 6], 2);
    draw.line(ctx, survolF ? TEXTE : TEXTE_DOUX, [fc[0] + 6, fc[1] - 6], [fc[0] - 6, fc[1] + 6], 2);
    y += pTag.get_linesize() + 6;
    texte(ctx, pTitre, tr(et.titre), TEXTE, [bulle.left + pad, y]);
    y += pTitre.get_linesize() + 8;
    y = texteMultiligne(ctx, pTxt, corps, [200, 204, 214], [bulle.left + pad, y], lb - 2 * pad) + 14;
    draw.line(ctx, [40, 44, 56], [bulle.left + pad, y], [bulle.right - pad, y]);
    y += 12;
    const yb = y + Math.floor((pB.get_linesize() + 14) / 2) - 7;
    const dernier = this.etape === ETAPES.length - 1;
    z.suivant = bouton(ctx, pB, tr(dernier ? "Terminer" : "Suivant"), [bulle.right - pad, yb], "midright", "plein", JAUNE);
    if (this.etape > 0) {
      const pos = [z.suivant.left - 8, yb];
      z.precedent = bouton(ctx, pB, tr("Précédent"), pos, "midright", "cadre", null, false);
      if (z.precedent.collidepoint(souris)) bouton(ctx, pB, tr("Précédent"), pos, "midright", "cadre", null, true);
    }
    const lien = tr("Ne plus afficher l'aide");
    const rl = texte(ctx, pLien, lien, z.ne_plus?.collidepoint(souris) ? TEXTE : TEXTE_DOUX, [bulle.left + pad, yb], "midleft");
    z.ne_plus = rl.inflate(8, 10);
    const survolL = z.ne_plus.collidepoint(souris);
    if (survolL) texte(ctx, pLien, lien, TEXTE, [bulle.left + pad, yb], "midleft");
    draw.line(ctx, survolL ? TEXTE : TEXTE_DOUX, [rl.left, rl.bottom - 2], [rl.right, rl.bottom - 2]);
    y = yb + Math.floor((pB.get_linesize() + 14) / 2) + 8;
    texte(ctx, pAide, tr("[←/→] ou stick  ·  [Entrée] ou A : suivant  ·  [Échap] : fermer"), TEXTE_DOUX, [bulle.centerx, y], "midtop");
    this._zones = z;
  }
}
