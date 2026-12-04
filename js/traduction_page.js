// Traduction des textes fixes de la page HTML (barre, menus, fenêtres) dans la langue choisie.
// Le texte français d'origine de chaque nœud est gardé : on peut repasser du français à
// l'anglais autant de fois qu'on veut. Les textes changés par le code (état, manette…)
// sont traduits là où ils sont écrits (interface.js).

import { tr } from "./langue.js";

const ATTRIBUTS = ["title", "aria-label", "placeholder"];
const ORIGINAUX = new WeakMap();   // nœud texte -> texte français d'origine

function traduireTexte(noeud) {
  if (!ORIGINAUX.has(noeud)) ORIGINAUX.set(noeud, noeud.nodeValue);
  const fr = ORIGINAUX.get(noeud);
  const coeur = fr.replace(/\s+/g, " ").trim();
  if (!coeur) return;
  const avant = fr.match(/^\s*/)[0], apres = fr.match(/\s*$/)[0];
  const t = tr(coeur);
  if (t !== coeur || noeud.nodeValue !== fr) noeud.nodeValue = avant + t + apres;
}

/** Traduit les nœuds texte et les attributs title / aria-label / placeholder sous `racine`. */
export function traduirePage(racine = document.body) {
  const marche = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement && !n.parentElement.closest("script, style, textarea, pre, canvas, noscript, [data-sans-traduction]")
      ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  for (let n = marche.nextNode(); n; n = marche.nextNode()) traduireTexte(n);
  for (const el of racine.querySelectorAll("[title], [aria-label], [placeholder]")) {
    for (const a of ATTRIBUTS) {
      if (!el.hasAttribute(a)) continue;
      const cle = `fr${a.replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase())}`;   // data-fr-title…
      if (el.dataset[cle] === undefined) el.dataset[cle] = el.getAttribute(a);
      el.setAttribute(a, tr(el.dataset[cle]));
    }
  }
}
