// Barre d'application en HTML autour du canvas : onglets, mode, état de la manette,
// boutons de l'onglet courant, menu « plus », raccourcis, import des sessions.
// Les raccourcis clavier de l'appli Windows restent tous actifs (main.js).

import * as sauvegarde from "./sauvegarde.js";
import * as icones from "./icones.js";
import { JAUNE, ROUGE, VERT } from "./theme.js";
import { FenetreParametres } from "./reglages.js";
import { versionComplete } from "./version.js";
import * as langue from "./langue.js";
import { tr, trf, trn } from "./langue.js";
import { ELEMENTS_BARRE } from "./visite.js";
import { traduirePage } from "./traduction_page.js";
import { AlerteFocus, nomNavigateur } from "./alerte_focus.js";

const $ = (sel, racine = document) => racine.querySelector(sel);
const $$ = (sel, racine = document) => [...racine.querySelectorAll(sel)];

/** Retire les aides clavier « · [K] arrêter » des messages : les boutons les remplacent. */
export function sansRaccourcis(txt) {
  return txt.replace(/\s*·\s*\[[^\]]*\][^·]*/g, "").replace(/\s*\[[^\]]*\]\s*$/, "").trim();
}

function nomCourt(nom) {
  const n = (nom || "").replace(/\s*\((?:STANDARD GAMEPAD|Vendor|XInput)[^)]*\)\s*/gi, " ").trim();
  return n || tr("Manette");
}

function memeCouleur(a, b) {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
}

export class Interface {
  constructor(app, actions) {
    this.app = app;
    this.actions = actions; // { image(), pleinEcran() }
    this.racine = $("#appli");
    this._cache = new Map();
    this.alerte_focus = new AlerteFocus();
    icones.poser();
    this._langue = null;               // langue des textes de la page (retraduits quand elle change)
    this.parametres = new FenetreParametres(app, {
      touches: () => this.commande("touches"),
      vue_brute: () => this.commande("vue_brute"),
      importer: () => this.commande("importer"),
      historique: () => this.vueSession("historique"),
      revoir_aide: () => this.commande("aide"),
    });
    app.barre_externe = true;
    this._brancher();
  }

  // --- événements ---------------------------------------------------------------
  _brancher() {
    for (const b of $$(".onglets [data-onglet]")) b.addEventListener("click", () => this.app.changerOnglet(b.dataset.onglet));
    for (const b of $$(".mode [data-mode]")) {
      b.addEventListener("click", () => {
        if ((b.dataset.mode === "match") !== this.app.mode_match) this.app.touche("m");
      });
    }
    for (const b of $$("[data-vue]")) b.addEventListener("click", () => this.vueSession(b.dataset.vue));
    for (const b of $$("[data-cmd]")) b.addEventListener("click", () => this.commande(b.dataset.cmd));
    $("#btn-parametres").addEventListener("click", () => this.parametres.ouvrir());
    $("#btn-plein-ecran").addEventListener("click", () => this.actions.pleinEcran());
    $("#etat-manette").addEventListener("click", () => this.parametres.ouvrir("manette"));

    const menu = $("#menu");
    const btnMenu = $("#btn-menu");
    btnMenu.addEventListener("click", (ev) => {
      ev.stopPropagation();
      this.basculerMenu(menu.hidden);
    });
    for (const b of $$("[data-action]", menu)) {
      b.addEventListener("click", () => {
        this.basculerMenu(false);
        this.commande(b.dataset.action);
      });
    }
    document.addEventListener("mousedown", (ev) => {
      if (!menu.hidden && !menu.contains(ev.target) && ev.target !== btnMenu && !btnMenu.contains(ev.target)) this.basculerMenu(false);
    });
    menu.addEventListener("keydown", (ev) => {
      const items = $$("button", menu);
      const i = items.indexOf(document.activeElement);
      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        ev.preventDefault();
        items[(i + (ev.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus();
      } else if (ev.key === "Escape") {
        this.basculerMenu(false);
        btnMenu.focus();
      }
    });

    for (const dlg of $$("dialog")) {
      for (const b of $$("[data-fermer]", dlg)) b.addEventListener("click", () => dlg.close());
      // Clic sur le fond assombri : ferme la fenêtre.
      dlg.addEventListener("mousedown", (ev) => {
        if (ev.target === dlg) dlg.close();
      });
    }

    const entree = $("#fichiers-import");
    entree.addEventListener("change", async () => {
      await this.importer([...entree.files]);
      entree.value = "";
    });

    // Les boutons ne gardent pas le focus : Espace et Entrée restent aux raccourcis de l'appli.
    for (const b of $$(".barre button, .outils button")) b.addEventListener("mouseup", () => b.blur());
  }

  basculerMenu(ouvrir) {
    const menu = $("#menu");
    menu.hidden = !ouvrir;
    $("#btn-menu").setAttribute("aria-expanded", String(ouvrir));
    if (ouvrir) $("button", menu).focus();
  }

  menuOuvert() {
    return !$("#menu").hidden;
  }

  dialogueOuvert() {
    return $$("dialog").some((d) => d.open);
  }

  ouvrirRaccourcis() {
    $("#raccourcis").showModal();
  }

  vueSession(vue) {
    const app = this.app;
    if (vue === "rapport" && app.rapport === null) return;
    app.changerOnglet("session");
    app.vue_historique = vue === "historique";
    app.vue_rapport = vue === "rapport";
  }

  commande(cmd) {
    const app = this.app;
    const cles = {
      precedente: "arrowleft", suivante: "arrowright", direct: " ", ralenti: "r", compte: "k", fantome: "g", chronologie: "j",
      objectif: "o", nouvelle_serie: "n", touches: "c", vue_brute: "d", image: "p",
    };
    if (cmd in cles) app.touche(cles[cmd]);
    else if (cmd === "fin_match") app.finDeMatch();
    else if (cmd === "ouvrir_session" || cmd === "revoir_kickoffs") app.touche("enter");
    else if (cmd === "retour_choix") app.exercices.revenir();
    else if (cmd === "mode_avance") app.exercices.basculerAvance();
    else if (cmd === "importer") $("#fichiers-import").click();
    else if (cmd === "raccourcis") this.ouvrirRaccourcis();
    else if (cmd === "frequence") window.open("test-frequence.html", "_blank", "noopener");
    else if (cmd === "langue") app.ouvrirLangue();
    else if (cmd === "aide") {
      this.parametres.fermer();
      app.changerOnglet("tentative");
      app.revoirAide();
    }
    if (cmd === "touches" || cmd === "vue_brute") this.parametres.fermer();
  }

  async importer(fichiers) {
    const app = this.app;
    fichiers = fichiers.filter((f) => f.name.toLowerCase().endsWith(".jsonl"));
    if (!fichiers.length) {
      app.dire(tr("Choisis des fichiers .jsonl (dossier sessions de l'appli Windows)."));
      return;
    }
    let n = 0, s = 0, deja = 0;
    for (const f of fichiers) {
      const r = sauvegarde.importer(f.name, await f.text());
      if (r.deja) deja++;
      else { s++; n += r.n; }
    }
    app.dire(tr("Import : ") + trn(s, "{n} session", "{n} sessions") + ", " + trn(n, "{n} tentative", "{n} tentatives")
      + (deja ? " (" + trn(deja, "{n} déjà présente", "{n} déjà présentes") + ")" : "") + ".", 6);
    this.parametres.fermer();
    this.vueSession("historique");
  }

  // --- mise à jour à chaque image (seulement ce qui change) -----------------------
  _poser(cle, valeur, appliquer) {
    if (this._cache.get(cle) === valeur) return;
    this._cache.set(cle, valeur);
    appliquer(valeur);
  }

  _classe(el, nom, oui) {
    this._poser(`${el.dataset.cmd || el.id || el.dataset.vue || el.dataset.onglet || el.dataset.mode}:${nom}:${el.closest("[data-pour]")?.dataset.pour || ""}`, oui, (v) => el.classList.toggle(nom, v));
  }

  _attr(el, nom, val) {
    this._poser(`${el.dataset.cmd || el.id || el.dataset.vue || el.dataset.onglet || el.dataset.mode}:@${nom}:${el.closest("[data-pour]")?.dataset.pour || ""}`, val, (v) => {
      if (typeof v === "boolean") el.toggleAttribute(nom, v);
      else el.setAttribute(nom, v);
    });
  }

  /** Textes fixes de la page dans la langue choisie (au démarrage et après chaque changement). */
  _traduire() {
    if (this._langue === langue.actuelle()) return;
    this._langue = langue.actuelle();
    traduirePage(document.body);
    document.title = trf("Analyseur de speedflip {version}", { version: versionComplete() });
    $("#version-menu").textContent = document.title;
    this.parametres.retraduire();
    this._cache.clear();                 // tous les textes dynamiques sont réécrits
  }

  maj() {
    const app = this.app;
    this._traduire();
    const verrou = app.ecran_touches !== null || app.ecran_langue !== null || app.presentation !== null;
    this._classe(this.racine, "verrou", verrou);
    // visite guidée : la barre est assombrie comme le canvas, sauf à l'étape qui la présente
    const cv = app.visite === null ? null : app.visite.cible;
    this._classe(this.racine, "visite", cv !== null && !cv.startsWith("barre"));
    this._classe(this.racine, "visite-barre", cv === "barre");
    this._classe(this.racine, "visite-element", cv !== null && cv.startsWith("barre_"));
    for (const [nom, sel] of Object.entries(ELEMENTS_BARRE)) {
      for (const el of $$(sel)) this._classe(el, "cible-visite", cv === nom);
    }

    for (const b of $$(".onglets [data-onglet]")) this._attr(b, "aria-selected", String(b.dataset.onglet === app.onglet));
    for (const b of $$(".mode [data-mode]")) this._attr(b, "aria-checked", String((b.dataset.mode === "match") === app.mode_match));
    for (const g of $$(".outils .groupe")) this._classe(g, "visible", g.dataset.pour === app.onglet);

    // Manette
    const info = app.source.info;
    const pastille = $("#etat-manette");
    let etatM, nom, freq = "", titre;
    const alerte = this._majAlerteFocus();
    if (!info.processus_vivant) [etatM, nom, titre] = ["ko", tr("Navigateur non compatible"), tr("Lecture de la manette impossible : utilise Chrome ou Edge.")];
    else if (alerte === "bloquee") {
      etatM = "ko";
      nom = tr("Bloquée par le jeu");
      titre = trf("{navigateur} ne transmet pas la manette tant que le jeu a le focus.", { navigateur: nomNavigateur() });
    } else if (info.connectee) {
      etatM = "ok";
      nom = nomCourt(info.nom);
      freq = app.intervalle_ms ? `${Math.round(1000 / app.intervalle_ms)} Hz` : "";
      titre = `${info.nom}\n${freq ? trf("Manette ≈ {freq}", { freq }) : tr("Bouge le stick pour mesurer la fréquence de la manette")} · `
        + trf("lecture {hz} Hz", { hz: Math.round(info.frequence_hz) }) + "\n" + tr("Clic : réglages de la manette");
    } else [etatM, nom, titre] = ["", tr("Aucune manette"), tr("Branche la manette et appuie sur un bouton.") + "\n" + tr("Clic : réglages de la manette")];
    this._poser("m:etat", etatM, (v) => { pastille.classList.toggle("ok", v === "ok"); pastille.classList.toggle("ko", v === "ko"); });
    this._poser("m:nom", nom, (v) => { $(".nom", pastille).textContent = v; });
    this._poser("m:freq", freq, (v) => { $(".freq", pastille).textContent = v; });
    this._poser("m:titre", titre, (v) => { pastille.title = v; });

    this._poser("pe", app.plein_ecran, (v) => {
      const b = $("#btn-plein-ecran");
      icones.changer(b, v ? "reduire" : "agrandir");
      b.title = v ? tr("Quitter le plein écran (T)") : tr("Plein écran (T)");
    });

    if (app.onglet === "tentative") this._majTentative();
    else if (app.onglet === "session") this._majSession();
    else this._majExercices();
    this._majEtat(verrou);
  }

  /** Encadré « le jeu a le focus, le navigateur ne transmet plus la manette » (alerte_focus.js). */
  _majAlerteFocus() {
    const info = this.app.source.info;
    const etat = this.alerte_focus.maj(performance.now(), {
      aLeFocus: document.hasFocus(),
      connectee: info.connectee,
      nbChangements: info.nb_changements,
      delaiS: this.app.conf.manette?.alerte_focus_s ?? 2,
    });
    const el = $("#alerte-focus");
    this._poser("alerte:texte", etat === null ? null : `${langue.actuelle()}:${etat}`, (v) => {
      if (v === null) {
        el.hidden = true;
        return;
      }
      const nav = nomNavigateur();
      const apres = etat === "apres";
      el.innerHTML = `<button class="icone fermer" data-icone="croix" title="${tr("Fermer")}" aria-label="${tr("Fermer")}"></button>`
        + `<h3>${trf(apres ? "{navigateur} n'a pas reçu la manette pendant que le jeu était au premier plan"
          : "{navigateur} ne reçoit plus la manette : le jeu est au premier plan", { navigateur: nav })}</h3>`
        + `<p>${trf("Sous Windows, {navigateur} ne transmet la manette qu'à la fenêtre active. Tant que Rocket League a le focus, la page ne voit aucun appui et rien n'est analysé. Aucun réglage de la page ne peut le contourner.", { navigateur: nav })}</p>`
        + `<p>${tr("Pour analyser pendant que tu joues :")}</p><ul>`
        + `<li>${tr("l'appli Windows, qui lit la manette même quand le jeu a le focus (et deux fois plus vite) :")} `
        + `<a href="telechargement/SpeedflipAnalyzer.zip" download>${tr("télécharger le zip")}</a></li>`
        + `<li>${tr("ou essaie cette page dans Firefox, qui lit encore la manette en arrière-plan.")}</li></ul>`
        + `<p class="doux">${tr("Sans le jeu, clique sur cette page : la manette refonctionne tout de suite.")}</p>`;
      icones.poser(el);
      $(".fermer", el).addEventListener("click", () => {
        this.alerte_focus.fermer();
        el.hidden = true;
        this._cache.delete("alerte:texte");
      });
      el.hidden = false;
    });
    return etat;
  }

  _btn(groupe, cmd) {
    return $(`.groupe[data-pour="${groupe}"] [data-cmd="${cmd}"]`);
  }

  _majTentative() {
    const app = this.app;
    const g = (c) => this._btn("tentative", c);
    const montree = app.montree();
    const serie = app.serie();
    const r = app.revue;
    const auRalenti = app.ralenti !== null && app.ralenti.tentative === montree;
    const enDirect = r === null && !auRalenti;
    this._classe(g("direct"), "actif", enDirect);
    this._attr(g("precedente"), "disabled", auRalenti ? false : r !== null ? r.index <= 0 : serie.length === 0);
    this._attr(g("suivante"), "disabled", auRalenti ? false : r === null || r.index >= r.tentatives.length - 1);
    this._attr(g("precedente"), "title", auRalenti ? tr("Image précédente (←)") : tr("Tentative précédente (←)"));
    this._attr(g("suivante"), "title", auRalenti ? tr("Image suivante (→)") : tr("Tentative suivante (→)"));
    this._classe(g("ralenti"), "actif-jaune", auRalenti);
    this._attr(g("ralenti"), "disabled", montree === null || montree.t_fin === null);
    this._classe(g("compte"), "actif", app.compte.actif);
    this._classe(g("fantome"), "actif", app.fantome_actif);
    this._classe(g("chronologie"), "actif", app.conf.affichage.chronologie !== false);
    const objectif = app.conf.entrainement.objectif_serie;
    this._classe(g("objectif"), "actif", app.objectif_actif && objectif > 0);
    this._attr(g("objectif"), "disabled", objectif <= 0);
    this._attr(g("objectif"), "title", objectif > 0 ? trf("Objectif : {n} réussites d'affilée (O)", { n: objectif }) : tr("Objectif désactivé (Paramètres › Entraînement)"));
    this._attr(g("fin_match"), "hidden", !app.mode_match);
  }

  _majSession() {
    const app = this.app;
    const vue = app.vue_rapport && app.rapport !== null ? "rapport" : app.vue_historique ? "historique" : "serie";
    for (const b of $$("[data-vue]")) {
      this._attr(b, "aria-checked", String(b.dataset.vue === vue));
      if (b.dataset.vue === "rapport") {
        this._attr(b, "disabled", app.rapport === null);
        this._attr(b, "title", app.rapport === null ? tr("Pas encore de rapport : passe en mode Match, puis « Fin de match »") : tr("Rapport du dernier match"));
      }
    }
    const g = (c) => this._btn("session", c);
    this._attr(g("ouvrir_session"), "hidden", vue !== "historique");
    this._attr(g("revoir_kickoffs"), "hidden", vue !== "rapport" || !app.rapport_tentatives.length);
    this._attr(g("fin_match"), "hidden", !app.mode_match);
  }

  _majExercices() {
    const ex = this.app.exercices;
    const g = (c) => this._btn("exercices", c);
    this._attr(g("retour_choix"), "hidden", ex.courant === null);
    this._classe(g("mode_avance"), "actif-jaune", ex.avance);
  }

  _majEtat(verrou) {
    let txt, classe = "";
    if (this.app.ecran_langue !== null) {
      txt = "Langue  ·  Language";
      classe = "jaune";
    } else if (this.app.presentation !== null) {
      txt = trf("Présentation · {n} / {total}", { n: this.app.presentation.page + 1, total: this.app.presentation.nbPages });
      classe = "jaune";
    } else if (this.app.visite !== null) {
      txt = tr("Visite guidée : [Échap] pour la fermer");
      classe = "jaune";
    } else if (verrou) {
      txt = tr("Touches de la manette : suis les consignes à l'écran");
      classe = "jaune";
    } else {
      const [info, coul] = this.app.etatBarre();
      txt = sansRaccourcis(info);
      if (memeCouleur(coul, JAUNE)) classe = "jaune";
      else if (memeCouleur(coul, ROUGE)) classe = "rouge";
      else if (memeCouleur(coul, VERT)) classe = "vert";
    }
    const el = $("#etat");
    this._poser("etat:txt", txt, (v) => { el.textContent = v; el.title = v; });
    this._poser("etat:classe", classe, (v) => { el.className = `etat ${v}`; });
  }
}
