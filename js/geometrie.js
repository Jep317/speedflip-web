// Conversions géométriques du stick.
//
// Convention du programme : x > 0 = droite, y > 0 = avant (stick poussé vers
// le haut). La Gamepad API donne l'axe Y à l'envers (haut = négatif), d'où la conversion.
//
// Angle : 0° = tout droit vers l'avant, négatif = gauche, positif = droite,
// ±180° = arrière. Exemple : 11 h ≈ -30°, 1 h ≈ +30°.

import { trf } from "./langue.js";

export function stickDepuisManette(ax, ay, inverserY = false) {
  let y = -ay;
  if (inverserY) y = -y;
  return [ax, y];
}

export function angleDeg(x, y) {
  if (x === 0 && y === 0) return 0;
  return (Math.atan2(x, y) * 180) / Math.PI;
}

export function amplitude(x, y) {
  return Math.hypot(x, y);
}

export function depasseZoneMorteDodge(x, y, zoneMorte, forme = "cercle") {
  if (forme === "losange") return Math.abs(x) + Math.abs(y) >= zoneMorte;
  return amplitude(x, y) >= zoneMorte;
}

/** -30° -> '11 h', 0° -> '12 h', 90° -> '3 h', 180° -> '6 h'. */
export function angleVersHorloge(angle) {
  const mod = ((angle % 360) + 360) % 360;
  // round() de Python : arrondi au pair sur les demis
  const v = mod / 30;
  let r = Math.round(v);
  if (Math.abs(v % 1) === 0.5) r = 2 * Math.round(v / 2);
  const heure = r % 12;
  return trf("{h} h", { h: heure === 0 ? 12 : heure });   // « 11 o'clock » en anglais
}

export function versEcran(x, y, cx, cy, rayon) {
  return [cx + x * rayon, cy - y * rayon];
}

export function pointPolaire(angle, r) {
  const a = (angle * Math.PI) / 180;
  return [r * Math.sin(a), r * Math.cos(a)];
}
