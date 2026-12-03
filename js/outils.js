// Petits utilitaires « à la Python » (formatage des nombres, agrégats).

/** f"{x:.{d}f}" */
export function fx(x, d = 0) {
  return Number(x).toFixed(d);
}

/** f"{x:+.{d}f}" */
export function sx(x, d = 0) {
  const s = Number(x).toFixed(d);
  return s.startsWith("-") ? s : "+" + s;
}

/** f"{x:g}" (6 chiffres significatifs, sans zéros inutiles) */
export function g(x) {
  if (Number.isInteger(x)) return String(x);
  return String(Number(Number(x).toPrecision(6)));
}

export function somme(vals) {
  let s = 0;
  for (const v of vals) s += v;
  return s;
}

export function maxPar(liste, cle) {
  let meilleur = null, vm = -Infinity;
  for (const e of liste) {
    const v = cle(e);
    if (meilleur === null || v > vm) { meilleur = e; vm = v; }
  }
  return meilleur;
}

export function minPar(liste, cle) {
  let meilleur = null, vm = Infinity;
  for (const e of liste) {
    const v = cle(e);
    if (meilleur === null || v < vm) { meilleur = e; vm = v; }
  }
  return meilleur;
}

/** Python round() : arrondi au pair le plus proche sur les demis. */
export function arrondi(x, d = 0) {
  const f = 10 ** d;
  const v = x * f;
  const r = Math.round(v);
  if (Math.abs(v % 1) === 0.5) return (2 * Math.round(v / 2)) / f;
  return r / f;
}

export function hypot(a, b) {
  return Math.hypot(a, b);
}

export function dist(p, q) {
  return Math.hypot(p[0] - q[0], p[1] - q[1]);
}

/** Date locale au format ISO (comme datetime.isoformat), précision au choix. */
export function isoLocal(date, precision = "seconds") {
  const p2 = (n) => String(n).padStart(2, "0");
  let s = `${date.getFullYear()}-${p2(date.getMonth() + 1)}-${p2(date.getDate())}T${p2(date.getHours())}:${p2(date.getMinutes())}:${p2(date.getSeconds())}`;
  if (precision === "milliseconds") s += "." + String(date.getMilliseconds()).padStart(3, "0");
  return s;
}

export function nomFichierDate(date) {
  const p2 = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${p2(date.getMonth() + 1)}-${p2(date.getDate())}_${p2(date.getHours())}${p2(date.getMinutes())}${p2(date.getSeconds())}`;
}
