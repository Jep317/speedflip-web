// Fenêtre Paramètres : catégories à gauche, réglages en formulaire à droite.
// Chaque changement réécrit la seule ligne concernée du texte de configuration
// (commentaires conservés), l'enregistre et l'applique tout de suite, sans recharger la page.

import * as cfg from "./config.js";
import * as icones from "./icones.js";
import { CATEGORIES } from "./reglages_schema.js";
import * as langue from "./langue.js";
import { tr } from "./langue.js";

const DEFAUTS = cfg.lireToml(cfg.CONFIG_PAR_DEFAUT);

const echapper = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const sansAccents = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const egal = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function decimales(pas) {
  const t = String(pas);
  return t.includes(".") ? t.split(".")[1].length : 0;
}

export class FenetreParametres {
  constructor(app, actions) {
    this.app = app;
    this.actions = actions;
    this.dlg = document.getElementById("parametres");
    this.nav = document.getElementById("categories");
    this.contenu = document.getElementById("contenu-parametres");
    this.recherche = document.getElementById("recherche-parametres");
    this.categorie = CATEGORIES[0].id;
    this._minuteries = new Map();
    this._construire();
    this.recherche.addEventListener("input", () => this._filtrer());
    this.dlg.addEventListener("close", () => {
      this.recherche.value = "";
      this._filtrer();
    });
  }

  // --- texte de configuration -----------------------------------------------------
  texte() {
    return cfg.texteUtilisateur() || cfg.CONFIG_PAR_DEFAUT;
  }

  valeur(s, k) {
    return this.app.conf[s]?.[k];
  }

  /** Écrit une valeur : texte mis à jour, vérifié, enregistré, appliqué. */
  definir(s, k, v) {
    const texte = cfg.definirValeur(this.texte(), s, k, v);
    return this._appliquerTexte(texte);
  }

  _appliquerTexte(texte) {
    const { conf, erreur } = cfg.charger(texte);
    if (erreur) {
      this._signaler(erreur.split(" — ")[0], true);
      return false;
    }
    if (!cfg.sauverTexte(texte)) {
      this._signaler(tr("Impossible d'enregistrer dans ce navigateur (stockage plein ou bloqué)."), true);
      return false;
    }
    this.app.appliquerConf(conf);
    this._signaler(tr("Enregistré"));
    return true;
  }

  _signaler(txt, erreur = false) {
    const el = document.getElementById("enregistre");
    el.textContent = erreur ? txt : `✓ ${txt}`;
    el.classList.toggle("erreur", erreur);
    el.classList.add("visible");
    clearTimeout(this._minuterieSignal);
    this._minuterieSignal = setTimeout(() => el.classList.remove("visible"), erreur ? 6000 : 1400);
  }

  // --- ouverture ------------------------------------------------------------------
  ouvrir(categorie = null) {
    this._rafraichir();
    if (!this.dlg.open) this.dlg.showModal();
    this.afficher(categorie || this.categorie);
    this.recherche.blur();
    this.nav.querySelector("button.actif")?.focus();
  }

  fermer() {
    if (this.dlg.open) this.dlg.close();
  }

  afficher(id) {
    this.categorie = id;
    if (this.recherche.value) {
      this.recherche.value = "";
      this._filtrer();
    }
    for (const b of this.nav.querySelectorAll("button")) b.classList.toggle("actif", b.dataset.cat === id);
    for (const s of this.contenu.querySelectorAll("section")) s.classList.toggle("cache", s.dataset.cat !== id);
    this.contenu.scrollTop = 0;
    if (id === "avance") this._chargerZoneTexte();
  }

  /** Langue changée : fenêtre reconstruite avec les textes traduits (valeurs et catégorie gardées). */
  retraduire() {
    const zone = document.getElementById("texte-config");
    const brouillon = zone && zone._modifie ? zone.value : null;
    this._construire();
    if (brouillon !== null) {
      const z = document.getElementById("texte-config");
      z.value = brouillon;
      z._modifie = true;
    }
    this._rafraichir();
    this.afficher(this.categorie);
  }

  // --- construction -----------------------------------------------------------------
  _construire() {
    this.nav.innerHTML = CATEGORIES.map((c) =>
      `<button data-cat="${c.id}" title="${echapper(tr(c.titre))}">${icones.svg(c.icone)}<span>${echapper(tr(c.titre))}</span><span class="nb" hidden></span></button>`).join("");
    for (const b of this.nav.querySelectorAll("button")) b.addEventListener("click", () => this.afficher(b.dataset.cat));
    if (this._navBranchee) return this._construireContenu();
    this._navBranchee = true;
    this.nav.addEventListener("keydown", (ev) => {
      if (ev.key !== "ArrowDown" && ev.key !== "ArrowUp") return;
      ev.preventDefault();
      const liste = [...this.nav.querySelectorAll("button")];
      const i = Math.max(0, liste.findIndex((b) => b.dataset.cat === this.categorie));
      const b = liste[(i + (ev.key === "ArrowDown" ? 1 : -1) + liste.length) % liste.length];
      this.afficher(b.dataset.cat);
      b.focus();
    });
    this._construireContenu();
  }

  _construireContenu() {
    this.contenu.innerHTML = CATEGORIES.map((c) => this._section(c)).join("") +
      `<p class="aucun-resultat cache">${echapper(tr("Aucun réglage ne correspond. Les réglages plus rares sont dans « Fichier de configuration »."))}</p>`;
    icones.poser(this.contenu);
    for (const ligne of this.contenu.querySelectorAll(".reglage[data-s]")) this._brancherReglage(ligne);
    for (const b of this.contenu.querySelectorAll("[data-action]")) this._brancherAction(b);
    this.contenu.querySelector("#r-langue")?.addEventListener("change", (ev) => {
      langue.definir(ev.target.value);       // la page et cette fenêtre se retraduisent à l'image suivante
      langue.sauverChoix(ev.target.value);
    });
    this._brancherZoneTexte();
  }

  _section(c) {
    let html = `<section data-cat="${c.id}" class="cache"><h3>${echapper(tr(c.titre))}</h3>`;
    if (c.intro) html += `<p class="intro">${echapper(tr(c.intro))}</p>`;
    if (c.texte) {
      html += `<div class="zone-texte">
        <textarea id="texte-config" spellcheck="false" aria-label="${echapper(tr("Fichier de configuration"))}"></textarea>
        <div class="boutons">
          <button class="bouton principal" id="btn-appliquer-texte">${echapper(tr("Appliquer"))}</button>
          <button class="bouton" id="btn-annuler-texte">${echapper(tr("Annuler les modifications"))}</button>
          <span class="message" id="message-config"></span>
        </div></div>`;
    }
    for (const g of c.groupes || []) {
      html += `<div class="groupe-reglages"><h4>${echapper(tr(g.titre))}</h4><div class="carte">`;
      html += g.champs.map((f) => this._champ(f)).join("");
      html += "</div></div>";
    }
    return html + "</section>";
  }

  _champ(f) {
    const aide = f.aide ? `<small>${echapper(tr(f.aide))}</small>` : "";
    // recherche : mots traduits et mots français
    const mots = echapper(sansAccents(`${tr(f.libelle)} ${tr(f.aide || "")} ${f.libelle} ${f.aide || ""} ${f.k || ""}`));
    const libelle = `<div class="libelle"><strong>${echapper(tr(f.libelle))}</strong>${aide}</div>`;
    if (f.type === "langue") {
      // Pas une clé du fichier de configuration : choix gardé à part (aussi à l'ouverture de la page et touche L).
      const options = langue.LANGUES.map(([code, nom]) =>
        `<option value="${code}"${code === langue.actuelle() ? " selected" : ""}>${echapper(nom)}</option>`).join("");
      return `<div class="reglage" data-mots="${mots} langue language"><label class="libelle" for="r-langue">`
        + `<strong>${echapper(tr(f.libelle))}</strong>${aide}</label><div class="controle"><select id="r-langue">${options}</select></div></div>`;
    }
    if (f.type === "action") {
      return `<div class="reglage" data-mots="${mots}">${libelle}<div class="controle">
        <button class="bouton${f.danger ? " danger" : ""}" data-action="${f.action}">${echapper(tr(f.bouton))}</button></div></div>`;
    }
    const id = `r-${f.s}-${f.k}`;
    let ctrl = "";
    if (f.type === "interrupteur") {
      ctrl = `<label class="interrupteur"><input type="checkbox" id="${id}" role="switch"><span></span></label>`;
    } else if (f.type === "choix") {
      ctrl = `<select id="${id}">${f.options.map(([v, l], i) => `<option value="${i}">${echapper(tr(l))}</option>`).join("")}</select>`;
    } else if (f.type === "cases") {
      ctrl = `<div class="cases" id="${id}">${f.options.map(([v, l]) => `<label><input type="checkbox" value="${v}">${echapper(tr(l))}</label>`).join("")}</div>`;
    } else if (f.type === "nombre") {
      const curseur = !f.libre && f.min !== undefined && f.max !== undefined;
      if (curseur) ctrl += `<input type="range" min="${f.min}" max="${f.max}" step="${f.pas ?? "any"}" aria-label="${echapper(tr(f.libelle))}">`;
      if (f.pourcent) ctrl += `<span class="lecture-valeur"></span>`;
      else ctrl += `<input type="number" id="${id}" step="${f.pas ?? "any"}"${f.libre && f.min !== undefined ? ` min="${f.min}" max="${f.max}"` : ""}>`;
      ctrl += `<span class="unite">${echapper(f.unite || "")}</span>`;
    }
    const raz = echapper(tr("Valeur par défaut"));
    ctrl += `<button class="icone raz" title="${raz}" aria-label="${raz}" data-icone="annuler"></button>`;
    // Cases : le libellé prend toute la largeur, les cases passent dessous et vont à la ligne.
    const classe = f.type === "cases" ? "reglage a-cases" : "reglage";
    return `<div class="${classe}" data-s="${f.s}" data-k="${f.k}" data-mots="${mots}"><label class="libelle" for="${id}"><strong>${echapper(tr(f.libelle))}</strong>${aide}</label><div class="controle">${ctrl}</div></div>`;
  }

  _schema(s, k) {
    for (const c of CATEGORIES) for (const g of c.groupes || []) for (const f of g.champs) if (f.s === s && f.k === k) return f;
    return null;
  }

  _brancherReglage(ligne) {
    const { s, k } = ligne.dataset;
    const f = this._schema(s, k);
    ligne._schema = f;
    const raz = ligne.querySelector(".raz");
    raz.addEventListener("click", () => {
      if (this.definir(s, k, DEFAUTS[s]?.[k])) this._rafraichirLigne(ligne);
    });
    if (f.type === "interrupteur") {
      ligne.querySelector("input").addEventListener("change", (ev) => {
        this.definir(s, k, ev.target.checked);
        this._rafraichirLigne(ligne);
      });
    } else if (f.type === "choix") {
      ligne.querySelector("select").addEventListener("change", (ev) => {
        this.definir(s, k, f.options[Number(ev.target.value)][0]);
        this._rafraichirLigne(ligne);
      });
    } else if (f.type === "cases") {
      for (const c of ligne.querySelectorAll("input")) {
        c.addEventListener("change", () => {
          const choisies = f.options.map(([v]) => v).filter((v) => ligne.querySelector(`input[value="${v}"]`).checked);
          this.definir(s, k, choisies);
          this._rafraichirLigne(ligne);
        });
      }
    } else if (f.type === "nombre") {
      const curseur = ligne.querySelector('input[type="range"]');
      const champ = ligne.querySelector('input[type="number"]');
      const entier = (f.pas ?? 1) >= 1 && Number.isInteger(f.pas ?? 1);
      const arrondir = (v) => (entier ? Math.round(v) : Number(v.toFixed(Math.max(2, decimales(f.pas ?? 0.01)))));
      const ecrire = (v, differe) => {
        clearTimeout(this._minuteries.get(ligne));
        const faire = () => {
          this.definir(s, k, v);
          this._rafraichirLigne(ligne, true);
        };
        if (differe) this._minuteries.set(ligne, setTimeout(faire, 120));
        else faire();
      };
      if (curseur) {
        curseur.addEventListener("input", () => {
          const v = arrondir(Number(curseur.value));
          this._afficherNombre(ligne, v, true);
          ecrire(v, true);
        });
      }
      if (champ) {
        champ.addEventListener("change", () => {
          const v = Number(champ.value.replace(",", "."));
          const ok = champ.value.trim() !== "" && Number.isFinite(v);
          ligne.classList.toggle("invalide", !ok);
          if (!ok) return;
          ecrire(arrondir(v), false);
          this._rafraichirLigne(ligne);
        });
        champ.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter") champ.blur();
        });
      }
    }
  }

  _brancherAction(b) {
    const action = b.dataset.action;
    b.addEventListener("click", () => {
      if (action === "defaut") {
        if (!b.classList.contains("confirmer")) {
          b.classList.add("confirmer");
          b.textContent = tr("Confirmer la remise à zéro");
          clearTimeout(b._minuterie);
          b._minuterie = setTimeout(() => {
            b.classList.remove("confirmer");
            b.textContent = tr("Valeurs par défaut");
          }, 4000);
          return;
        }
        clearTimeout(b._minuterie);
        b.classList.remove("confirmer");
        b.textContent = tr("Valeurs par défaut");
        cfg.sauverTexte(null);
        this.app.appliquerConf(cfg.charger().conf);
        this._rafraichir();
        this._signaler(tr("Valeurs par défaut rétablies"));
        return;
      }
      this.actions[action]?.();
    });
  }

  // --- valeurs affichées --------------------------------------------------------------
  _rafraichir() {
    for (const ligne of this.contenu.querySelectorAll(".reglage[data-s]")) this._rafraichirLigne(ligne);
    if (this.categorie === "avance") this._chargerZoneTexte();
  }

  _afficherNombre(ligne, v, saufCurseur = false) {
    const f = ligne._schema;
    const curseur = ligne.querySelector('input[type="range"]');
    const champ = ligne.querySelector('input[type="number"]');
    const lecture = ligne.querySelector(".lecture-valeur");
    if (curseur && !saufCurseur) curseur.value = v;
    if (champ && document.activeElement !== champ) champ.value = v;
    if (lecture) lecture.textContent = f.pourcent ? `${Math.round(v * 100)} %` : String(v);
  }

  _rafraichirLigne(ligne, saufCurseur = false) {
    const { s, k } = ligne.dataset;
    const f = ligne._schema;
    const v = this.valeur(s, k);
    ligne.classList.remove("invalide");
    ligne.classList.toggle("modifie", !egal(v, DEFAUTS[s]?.[k]));
    if (f.type === "interrupteur") ligne.querySelector("input").checked = Boolean(v);
    else if (f.type === "choix") {
      const i = f.options.findIndex(([o]) => egal(o, v));
      ligne.querySelector("select").value = String(Math.max(0, i));
    } else if (f.type === "cases") {
      for (const c of ligne.querySelectorAll("input")) c.checked = Array.isArray(v) && v.includes(c.value);
    } else if (f.type === "nombre") this._afficherNombre(ligne, v, saufCurseur);
  }

  // --- recherche --------------------------------------------------------------------------
  _filtrer() {
    const q = sansAccents(this.recherche.value.trim());
    const sections = [...this.contenu.querySelectorAll("section")];
    const vide = this.contenu.querySelector(".aucun-resultat");
    if (!q) {
      for (const l of this.contenu.querySelectorAll(".reglage")) l.classList.remove("cache");
      for (const g of this.contenu.querySelectorAll(".groupe-reglages")) g.classList.remove("cache");
      for (const s of sections) s.classList.toggle("cache", s.dataset.cat !== this.categorie);
      for (const b of this.nav.querySelectorAll("button")) {
        b.classList.toggle("actif", b.dataset.cat === this.categorie);
        b.querySelector(".nb").hidden = true;
      }
      vide.classList.add("cache");
      return;
    }
    const mots = q.split(/\s+/);
    let total = 0;
    for (const s of sections) {
      let n = 0;
      for (const g of s.querySelectorAll(".groupe-reglages")) {
        let ng = 0;
        for (const l of g.querySelectorAll(".reglage")) {
          const ok = mots.every((m) => l.dataset.mots.includes(m));
          l.classList.toggle("cache", !ok);
          if (ok) ng++;
        }
        g.classList.toggle("cache", ng === 0);
        n += ng;
      }
      s.classList.toggle("cache", n === 0);
      const b = this.nav.querySelector(`[data-cat="${s.dataset.cat}"]`);
      b.classList.remove("actif");
      const nb = b.querySelector(".nb");
      nb.hidden = n === 0;
      nb.textContent = n;
      total += n;
    }
    vide.classList.toggle("cache", total > 0);
    this.contenu.scrollTop = 0;
  }

  // --- fichier de configuration (texte) ------------------------------------------------------
  _chargerZoneTexte() {
    const zone = document.getElementById("texte-config");
    if (zone._modifie) return;
    zone.value = this.texte();
  }

  _brancherZoneTexte() {
    const zone = document.getElementById("texte-config");
    const msg = document.getElementById("message-config");
    zone.addEventListener("input", () => {
      zone._modifie = true;
      msg.textContent = tr("Modifications non appliquées");
      msg.className = "message";
    });
    zone.addEventListener("keydown", (ev) => {
      if (ev.key === "Tab") {
        ev.preventDefault();
        zone.setRangeText("    ", zone.selectionStart, zone.selectionEnd, "end");
        zone.dispatchEvent(new Event("input"));
      } else if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) {
        document.getElementById("btn-appliquer-texte").click();
      }
    });
    document.getElementById("btn-appliquer-texte").addEventListener("click", () => {
      const { erreur } = cfg.charger(zone.value);
      if (erreur) {
        msg.textContent = erreur.split(" — ")[0];
        msg.className = "message erreur";
        return;
      }
      if (this._appliquerTexte(zone.value)) {
        zone._modifie = false;
        msg.textContent = tr("Appliqué");
        msg.className = "message ok";
        for (const ligne of this.contenu.querySelectorAll(".reglage[data-s]")) this._rafraichirLigne(ligne);
      }
    });
    document.getElementById("btn-annuler-texte").addEventListener("click", () => {
      zone._modifie = false;
      zone.value = this.texte();
      msg.textContent = "";
    });
  }
}
