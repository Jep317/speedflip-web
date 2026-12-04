// Sauvegarde des sessions dans le navigateur (IndexedDB), au même format que les
// fichiers sessions/AAAA-MM-JJ_HHMMSS.jsonl de l'appli Windows (une ligne JSON par tentative).
//
// - 1re ligne : en-tête de la session (date, manette, version du format).
// - Puis une ligne par tentative terminée, écrite AUSSITÔT : entrées brutes horodatées,
//   instants clés, mode, série, et le résumé de l'analyse de l'époque.
// - La session n'est créée qu'à la première tentative (pas de session vide).
// - Les fichiers .jsonl de l'appli Windows peuvent être importés (glisser-déposer).
//
// Relecture : les tentatives sont reconstruites à partir des entrées brutes et RÉANALYSÉES
// avec la config actuelle.

import { FORMULE_SCORE, classer } from "./analyse.js";
import { DOUBLE_SAUT, FLIP, Tentative } from "./detection.js";
import { Entree } from "./touches.js";
import { isoLocal, nomFichierDate } from "./outils.js";
import { versionComplete } from "./version.js";
import { tr, trf } from "./langue.js";

export const VERSION = 1;
const BITS = ["saut", "boost", "roll", "roll_g", "roll_d", "accel"];
const BASE = "speedflip";
const MAGASIN = "lignes";

// ----------------------------------------------------------------------------
// Stockage : toutes les lignes en mémoire (lecture immédiate pour l'affichage),
// recopiées dans IndexedDB (écriture en tâche de fond).
class Stockage {
  constructor() {
    this.sessions = new Map();     // nom -> [lignes (chaînes JSON)]
    this.versions = new Map();     // nom -> compteur de modifications (cache des résumés)
    this.db = null;
    this.erreur = "";
  }

  async ouvrir() {
    if (typeof indexedDB === "undefined") {
      this.erreur = tr("Sauvegarde impossible : ce navigateur n'a pas de stockage (IndexedDB).");
      return;
    }
    try {
      this.db = await new Promise((ok, ko) => {
        const req = indexedDB.open(BASE, 1);
        req.onupgradeneeded = () => {
          const s = req.result.createObjectStore(MAGASIN, { autoIncrement: true });
          s.createIndex("session", "session");
        };
        req.onsuccess = () => ok(req.result);
        req.onerror = () => ko(req.error);
      });
      const toutes = await new Promise((ok, ko) => {
        const req = this.db.transaction(MAGASIN).objectStore(MAGASIN).getAll();
        req.onsuccess = () => ok(req.result);
        req.onerror = () => ko(req.error);
      });
      for (const r of toutes) this._memoire(r.session, r.ligne);
    } catch (e) {
      this.db = null;
      this.erreur = trf("Sauvegarde impossible : {ex}", { ex: e?.message ?? e });
    }
  }

  _memoire(nom, ligne) {
    if (!this.sessions.has(nom)) this.sessions.set(nom, []);
    this.sessions.get(nom).push(ligne);
    this.versions.set(nom, (this.versions.get(nom) ?? 0) + 1);
  }

  ajouter(nom, ligne) {
    this._memoire(nom, ligne);
    if (!this.db) return;
    try {
      const tx = this.db.transaction(MAGASIN, "readwrite");
      tx.objectStore(MAGASIN).add({ session: nom, ligne });
      tx.onerror = () => { this.erreur = trf("Sauvegarde impossible : {ex}", { ex: tx.error?.message ?? tr("erreur") }); };
    } catch (e) {
      this.erreur = trf("Sauvegarde impossible : {ex}", { ex: e?.message ?? e });
    }
  }

  noms() {
    return [...this.sessions.keys()].sort();
  }

  lignes(nom) {
    return this.sessions.get(nom) ?? [];
  }
}

export const stockage = new Stockage();

// ----------------------------------------------------------------------------
// Tentative <-> dictionnaire JSON
function msRel(t, instant) {
  return instant === null || instant === undefined ? null : Math.round((instant - t.t1) * 1000 * 1000) / 1000;
}

function r(x, d) {
  const f = 10 ** d;
  return Math.round(x * f) / f;
}

export function versDict(t, serie, modeMatch, decalageHorloge) {
  const entrees = t.entrees.map((e) => {
    let bits = 0;
    BITS.forEach((nom, i) => { if (e[nom]) bits |= 1 << i; });
    return [r((e.t - t.t1) * 1000, 3), r(e.x, 4), r(e.y, 4), bits];
  });
  const d = {
    type: "tentative", numero: t.numero, serie, mode_match: modeMatch,
    date: isoLocal(new Date((t.t1 + decalageHorloge) * 1000), "milliseconds"),
    t1: t.t1, genre: t.type, x2: t.x2, y2: t.y2,
    t1_relache_ms: msRel(t, t.t1_relache), t2_ms: msRel(t, t.t2), t2_relache_ms: msRel(t, t.t2_relache),
    fin_ms: msRel(t, t.t_fin), appui_tardif_ms: msRel(t, t.appui_tardif),
    saut_precedent_ms: msRel(t, t.t_saut_precedent),
    kickoff: t.kickoff, candidat: t.candidat, entrees,
    depart: t.depart ?? null,
  };
  const a = t.analyse;
  if (a !== null) {
    const v = {};
    for (const [k, val] of Object.entries(a.v)) {
      if (val === null || ["number", "string", "boolean"].includes(typeof val)) v[k] = val;
    }
    d.analyse = {
      score: a.score, formule: a.v.score_formule ?? null, verdict: a.verdict, resultat: a.resultat,
      avertissements: a.avertissements, detail: a.detail.map((p) => [p.cle, Math.round(p.points * 10) / 10]), v,
    };
  }
  return d;
}

export function depuisDict(d) {
  const t1 = d.t1;
  const instant = (cle) => (d[cle] === null || d[cle] === undefined ? null : t1 + d[cle] / 1000);
  const entrees = d.entrees.map(([ms, x, y, bits]) => new Entree(t1 + ms / 1000, x, y,
    ...BITS.map((_, i) => Boolean((bits >> i) & 1))));
  const t = new Tentative({ numero: d.numero, t1, entrees });
  t.t1_relache = instant("t1_relache_ms");
  t.t2 = instant("t2_ms");
  t.t2_relache = instant("t2_relache_ms");
  t.t_fin = instant("fin_ms");
  t.appui_tardif = instant("appui_tardif_ms");
  t.t_saut_precedent = instant("saut_precedent_ms");
  t.x2 = d.x2;
  t.y2 = d.y2;
  t.type = d.genre;
  t.kickoff = d.kickoff ?? false;
  t.candidat = d.candidat ?? true;
  t.date = d.date ?? null;
  t.serie = d.serie ?? 1;
  t.mode_match = d.mode_match ?? false;
  t.analyse_enregistree = d.analyse ?? null;
  if (d.depart) t.depart = d.depart;
  return t;
}

// ----------------------------------------------------------------------------
/** Écrit la session en cours, une ligne par tentative. */
export class Enregistreur {
  constructor(conf) {
    this.actif = Boolean(conf.sauvegarde?.actif ?? true);
    this.debut = new Date();
    this.decalage = Date.now() / 1000 - performance.now() / 1000;
    this.chemin = nomFichierDate(this.debut);
    this._entete = false;
  }

  get erreur() {
    return stockage.erreur;
  }

  ecrire(t, serie, modeMatch, manette = "") {
    this._ajouter(versDict(t, serie, modeMatch, this.decalage), manette);
  }

  ecrireRapport(rapport, manette = "") {
    this._ajouter(rapport, manette);
  }

  dateDe(t) {
    if (t.date) return t.date;
    return isoLocal(new Date((t.t1 + this.decalage) * 1000), "milliseconds");
  }

  _ajouter(ligne, manette) {
    if (!this.actif) return;
    if (!this._entete) {
      stockage.ajouter(this.chemin, JSON.stringify({
        type: "session", version: VERSION, debut: isoLocal(this.debut), manette, programme: versionComplete(),
      }));
      this._entete = true;
    }
    stockage.ajouter(this.chemin, JSON.stringify(ligne));
  }
}

/** [en-tête, lignes de tentatives]. Une ligne abîmée est ignorée. */
export function lire(nom) {
  let entete = {};
  const lignes = [];
  for (const brute of stockage.lignes(nom)) {
    let d;
    try { d = JSON.parse(brute); } catch { continue; }
    if (d?.type === "session") entete = d;
    else if (d?.type === "tentative") lignes.push(d);
  }
  return [entete, lignes];
}

export function lireRapports(nom) {
  const res = [];
  for (const brute of stockage.lignes(nom)) {
    try {
      const d = JSON.parse(brute);
      if (d?.type === "rapport_match") res.push(d);
    } catch { /* ligne abîmée */ }
  }
  return res;
}

/** Tentatives d'une session, reconstruites et réanalysées avec la config actuelle. */
export function charger(nom, conf) {
  const [entete, lignes] = lire(nom);
  const tentatives = [];
  for (const d of lignes) {
    let t;
    try { t = depuisDict(d); } catch { continue; }
    classer(t, conf);
    tentatives.push(t);
  }
  return [entete, tentatives];
}

export function comptees(tentatives) {
  return tentatives.filter((t) => t.analyse !== null && (t.candidat || !t.mode_match));
}

function moyenne(vals) {
  const v = vals.filter((x) => x !== null && x !== undefined);
  return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null;
}

/** Score d'une ligne avec la formule actuelle (réanalysée si enregistrée avec une ancienne formule). */
export function scoreActuel(d, conf) {
  const a = d.analyse || {};
  if (a.formule === FORMULE_SCORE) return a.score ?? null;
  try {
    const t = depuisDict(d);
    classer(t, conf);
    return t.analyse !== null ? t.analyse.score : a.score ?? null;
  } catch {
    return a.score ?? null;
  }
}

export function resumer(nom, conf) {
  const [entete, lignes] = lire(nom);
  const comptes = lignes.filter((d) => d.analyse && (d.genre === FLIP || d.genre === DOUBLE_SAUT)
    && ((d.candidat ?? true) || !d.mode_match));
  if (!comptes.length) return null;
  const seuil = conf.session.seuil_reussite;
  const scores = comptes.map((d) => scoreActuel(d, conf));
  const v = comptes.filter((d) => d.genre === FLIP).map((d) => d.analyse.v);
  return {
    chemin: nom, debut: entete.debut || comptes[0].date || "", n: comptes.length,
    taux: (100 * scores.filter((s) => s >= seuil).length) / scores.length,
    score: moyenne(scores),
    angle: moyenne(v.map((x) => (x.angle !== null && x.angle !== undefined ? Math.abs(x.angle) : null))),
    cancel: moyenne(v.map((x) => x.cancel_ms)),
    avance: moyenne(v.map((x) => x.avance_cancel_ms)),
    kickoffs: comptes.filter((d) => d.kickoff).length,
  };
}

/** Liste des sessions enregistrées, avec résumés mis en cache. */
export class Catalogue {
  constructor(conf) {
    this.conf = conf;
    this._cache = new Map();
  }

  sessions() {
    const res = [];
    for (const nom of stockage.noms()) {
      const cle = `${nom}|${stockage.versions.get(nom)}`;
      if (!this._cache.has(cle)) this._cache.set(cle, resumer(nom, this.conf));
      const s = this._cache.get(cle);
      if (s !== null) res.push(s);
    }
    return res;
  }

  rapports() {
    const res = [];
    for (const nom of stockage.noms()) {
      const cle = `rapports|${nom}|${stockage.versions.get(nom)}`;
      if (!this._cache.has(cle)) this._cache.set(cle, lireRapports(nom));
      res.push(...this._cache.get(cle));
    }
    return res.sort((a, b) => (a.fin || "").localeCompare(b.fin || ""));
  }
}

/** Importe un fichier .jsonl de l'appli Windows. Renvoie le nombre de tentatives importées. */
export function importer(nomFichier, texte) {
  const nom = nomFichier.replace(/\.jsonl$/i, "");
  if (stockage.sessions.has(nom)) return { nom, n: 0, deja: true };
  let n = 0;
  const lignes = texte.split(/\r?\n/).filter((l) => l.trim());
  for (const l of lignes) {
    try {
      const d = JSON.parse(l);
      if (d?.type === "tentative") n++;
      if (d?.type) stockage.ajouter(nom, l);
    } catch { /* ligne abîmée */ }
  }
  return { nom, n, deja: false };
}

export function nomImage(numero) {
  return `${nomFichierDate(new Date())}${numero !== null && numero !== undefined ? `_tentative${numero}` : ""}.png`;
}
