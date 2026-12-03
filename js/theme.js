// Couleurs, polices et petits utilitaires de dessin (thème sombre), sur un <canvas>.
// Reprend l'API de dessin de pygame utilisée par l'appli Windows (Rect, draw.*, texte),
// pour que les vues soient portées presque ligne à ligne.

export const FOND = [16, 18, 24];
export const PANNEAU = [26, 29, 38];
export const LIGNE = [58, 63, 78];
export const TEXTE = [225, 228, 235];
export const TEXTE_DOUX = [140, 146, 160];
export const VERT = [80, 200, 120];
export const ORANGE = [255, 150, 40];
export const ROUGE = [235, 80, 80];
export const BLEU = [80, 160, 255];
export const JAUNE = [255, 215, 60];
export const ZONE_IDEALE = [80, 200, 120, 55];
export const ZONE_CANCEL = [90, 140, 255, 45];

export function css(c) {
  if (typeof c === "string") return c;
  if (c.length === 4) return `rgba(${c[0]},${c[1]},${c[2]},${(c[3] / 255).toFixed(3)})`;
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

const tr = Math.trunc;

// ----------------------------------------------------------------------------
export class Rect {
  constructor(x, y, w, h) {
    if (Array.isArray(x)) [x, y, w, h] = x;
    this.x = tr(x);
    this.y = tr(y);
    this.w = tr(w);
    this.h = tr(h);
  }

  get left() { return this.x; }
  set left(v) { this.x = tr(v); }
  get top() { return this.y; }
  set top(v) { this.y = tr(v); }
  get width() { return this.w; }
  get height() { return this.h; }
  get right() { return this.x + this.w; }
  set right(v) { this.x = tr(v) - this.w; }
  get bottom() { return this.y + this.h; }
  set bottom(v) { this.y = tr(v) - this.h; }
  get centerx() { return this.x + Math.floor(this.w / 2); }
  set centerx(v) { this.x = tr(v) - Math.floor(this.w / 2); }
  get centery() { return this.y + Math.floor(this.h / 2); }
  set centery(v) { this.y = tr(v) - Math.floor(this.h / 2); }
  get center() { return [this.centerx, this.centery]; }
  set center([cx, cy]) { this.centerx = cx; this.centery = cy; }
  get topleft() { return [this.x, this.y]; }
  set topleft([x, y]) { this.x = tr(x); this.y = tr(y); }
  get size() { return [this.w, this.h]; }

  inflate(dx, dy) {
    return new Rect(this.x - Math.floor(dx / 2), this.y - Math.floor(dy / 2), this.w + dx, this.h + dy);
  }

  collidepoint([px, py]) {
    return px >= this.x && px < this.x + this.w && py >= this.y && py < this.y + this.h;
  }

  /** Rect placé selon une ancre pygame ("topleft", "midtop", "center"…). */
  static ancre(w, h, ancre, [x, y]) {
    const r = new Rect(0, 0, w, h);
    switch (ancre) {
      case "topleft": r.left = x; r.top = y; break;
      case "topright": r.right = x; r.top = y; break;
      case "bottomleft": r.left = x; r.bottom = y; break;
      case "bottomright": r.right = x; r.bottom = y; break;
      case "midtop": r.centerx = x; r.top = y; break;
      case "midbottom": r.centerx = x; r.bottom = y; break;
      case "midleft": r.left = x; r.centery = y; break;
      case "midright": r.right = x; r.centery = y; break;
      case "center": r.centerx = x; r.centery = y; break;
      default: r.left = x; r.top = y;
    }
    return r;
  }
}

// ----------------------------------------------------------------------------
// Dessin (équivalents de pygame.draw)
function rondi(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  if (r <= 0) ctx.rect(x, y, w, h);
  else ctx.roundRect(x, y, w, h, r);
}

export const draw = {
  rect(ctx, coul, rect, largeur = 0, rayon = 0) {
    if (Array.isArray(rect)) rect = new Rect(...rect);
    if (rect.w <= 0 || rect.h <= 0) return;
    if (largeur > 0) {
      ctx.strokeStyle = css(coul);
      ctx.lineWidth = largeur;
      rondi(ctx, rect.x + largeur / 2, rect.y + largeur / 2, rect.w - largeur, rect.h - largeur, Math.max(0, rayon - largeur / 2));
      ctx.stroke();
    } else {
      ctx.fillStyle = css(coul);
      rondi(ctx, rect.x, rect.y, rect.w, rect.h, rayon);
      ctx.fill();
    }
  },

  line(ctx, coul, p0, p1, largeur = 1) {
    const d = largeur % 2 === 1 ? 0.5 : 0;
    ctx.strokeStyle = css(coul);
    ctx.lineWidth = largeur;
    ctx.lineCap = "butt";
    ctx.beginPath();
    ctx.moveTo(p0[0] + d, p0[1] + d);
    ctx.lineTo(p1[0] + d, p1[1] + d);
    ctx.stroke();
  },

  lines(ctx, coul, ferme, pts, largeur = 1) {
    if (pts.length < 2) return;
    ctx.strokeStyle = css(coul);
    ctx.lineWidth = largeur;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    if (ferme) ctx.closePath();
    ctx.stroke();
    ctx.lineJoin = "miter";
    ctx.lineCap = "butt";
  },

  circle(ctx, coul, centre, r, largeur = 0) {
    if (r <= 0) return;
    ctx.beginPath();
    if (largeur > 0) {
      ctx.strokeStyle = css(coul);
      ctx.lineWidth = largeur;
      ctx.arc(centre[0], centre[1], Math.max(0.1, r - largeur / 2), 0, 2 * Math.PI);
      ctx.stroke();
    } else {
      ctx.fillStyle = css(coul);
      ctx.arc(centre[0], centre[1], r, 0, 2 * Math.PI);
      ctx.fill();
    }
  },

  polygon(ctx, coul, pts, largeur = 0) {
    if (pts.length < 3) return;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    if (largeur > 0) {
      ctx.strokeStyle = css(coul);
      ctx.lineWidth = largeur;
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.lineJoin = "miter";
    } else {
      ctx.fillStyle = css(coul);
      ctx.fill();
    }
  },
};

// ----------------------------------------------------------------------------
// Polices
const FAMILLE = '"Segoe UI", "Segoe UI Variable", Arial, sans-serif';

export class Police {
  constructor(ctx, taille, gras) {
    this.ctx = ctx;
    this.taille = taille;
    this.gras = gras;
    this.css = `${gras ? "bold " : ""}${taille}px ${FAMILLE}`;
    ctx.save();
    ctx.font = this.css;
    const m = ctx.measureText("Hgéq");
    ctx.restore();
    this.ascent = m.fontBoundingBoxAscent ?? taille * 1.08;
    this.descent = m.fontBoundingBoxDescent ?? taille * 0.25;
    this.hauteur = Math.ceil(this.ascent + this.descent);
    this._largeurs = new Map();
  }

  get_linesize() {
    return this.hauteur;
  }

  largeur(chaine) {
    let w = this._largeurs.get(chaine);
    if (w === undefined) {
      this.ctx.save();
      this.ctx.font = this.css;
      w = Math.ceil(this.ctx.measureText(chaine).width);
      this.ctx.restore();
      if (this._largeurs.size > 2000) this._largeurs.clear();
      this._largeurs.set(chaine, w);
    }
    return w;
  }

  size(chaine) {
    return [this.largeur(chaine), this.hauteur];
  }
}

export class Polices {
  constructor(ctx) {
    this.ctx = ctx;
    this._cache = new Map();
  }

  get(taille, gras = false) {
    const t = Math.max(8, Math.trunc(taille));
    const cle = `${t}|${gras}`;
    if (!this._cache.has(cle)) this._cache.set(cle, new Police(this.ctx, t, gras));
    return this._cache.get(cle);
  }
}

export function texte(ctx, police, chaine, couleur, pos, ancre = "topleft") {
  chaine = String(chaine);
  const [w, h] = police.size(chaine);
  const r = Rect.ancre(w, h, ancre, pos);
  ctx.font = police.css;
  ctx.fillStyle = css(couleur);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillText(chaine, r.x, r.y + police.ascent);
  return r;
}

/** Texte avec retour à la ligne automatique. Renvoie le y sous le dernier mot. */
export function texteMultiligne(ctx, police, chaine, couleur, pos, largeur) {
  let [x, y] = pos;
  let ligne = "";
  for (const mot of chaine.split(/\s+/).filter(Boolean)) {
    const essai = `${ligne} ${mot}`.trim();
    if (police.size(essai)[0] > largeur && ligne) {
      texte(ctx, police, ligne, couleur, [x, y]);
      y += police.get_linesize();
      ligne = mot;
    } else {
      ligne = essai;
    }
  }
  if (ligne) {
    texte(ctx, police, ligne, couleur, [x, y]);
    y += police.get_linesize();
  }
  return y;
}

export function melange(a, b, f) {
  return [0, 1, 2].map((i) => Math.trunc(a[i] + (b[i] - a[i]) * f));
}

export function avecAlpha(c, a) {
  return [c[0], c[1], c[2], a];
}

export function etoile(ctx, coul, centre, r, contour = FOND) {
  const [cx, cy] = centre;
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = ((-90 + i * 36) * Math.PI) / 180;
    const rr = i % 2 === 0 ? r : r * 0.45;
    pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
  }
  draw.polygon(ctx, coul, pts);
  if (contour && (contour.length < 4 || contour[3] > 0)) draw.polygon(ctx, contour, pts, 2);
}

export function croix(ctx, coul, centre, r, epaisseur = 4) {
  const [cx, cy] = centre;
  for (const dx of [-r, r]) draw.line(ctx, FOND, [cx - dx, cy - r], [cx + dx, cy + r], epaisseur + 3);
  for (const dx of [-r, r]) draw.line(ctx, coul, [cx - dx, cy - r], [cx + dx, cy + r], epaisseur);
}

export function rond(ctx, coul, centre, r, contour = FOND) {
  draw.circle(ctx, coul, [Math.trunc(centre[0]), Math.trunc(centre[1])], Math.trunc(r));
  draw.circle(ctx, contour, [Math.trunc(centre[0]), Math.trunc(centre[1])], Math.trunc(r), 2);
}

/** Petite étiquette arrondie allumée quand `actif`. */
export function pastille(ctx, police, libelle, actif, coulActive, pos) {
  const [w, h] = police.size(libelle);
  const rect = new Rect(pos[0], pos[1], w + 18, h + 8);
  draw.rect(ctx, actif ? coulActive : LIGNE, rect, 0, Math.floor(rect.height / 2));
  texte(ctx, police, libelle, actif ? FOND : TEXTE_DOUX, rect.center, "center");
  return rect;
}
