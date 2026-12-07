// Point d'entrée : barre d'application (interface.js), canvas, boucle d'affichage, clavier / souris.

import * as cfg from "./config.js";
import * as sauvegarde from "./sauvegarde.js";
import { Application, chargerEtat } from "./app.js";
import { SourceManette } from "./entrees.js";
import { Polices } from "./theme.js";
import { activerAudio } from "./exercices/son.js";
import { Interface } from "./interface.js";
import * as panneau from "./panneau.js";
import { versionComplete } from "./version.js";
import * as langue from "./langue.js";
import { tr, trf } from "./langue.js";

const LARGEUR_MIN = 1000;
const HAUTEUR_MIN = 640;

const canvas = document.getElementById("ecran");
const scene = document.getElementById("scene");
const ctx = canvas.getContext("2d");
const polices = new Polices(ctx);
let echelle = 1;
let logique = [LARGEUR_MIN, HAUTEUR_MIN];

function redimensionner() {
  const l = Math.max(1, scene.clientWidth), h = Math.max(1, scene.clientHeight);
  // Fenêtre plus petite que 1000 × 640 : tout est réduit (comme la taille minimale de l'appli Windows),
  // en gardant toute la surface de la fenêtre.
  echelle = Math.min(1, l / LARGEUR_MIN, h / HAUTEUR_MIN);
  logique = [l / echelle, h / echelle];
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(l * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${l}px`;
  canvas.style.height = `${h}px`;
  ctx.setTransform(dpr * echelle, 0, 0, dpr * echelle, 0, 0);
}

function versLogique(ev) {
  const r = canvas.getBoundingClientRect();
  return [(ev.clientX - r.left) / echelle, (ev.clientY - r.top) / echelle];
}

async function demarrer() {
  // L'écran de langue n'est proposé qu'à la 1re visite : un choix déjà gardé = déjà proposé.
  const choixLangue = langue.chargerChoix();
  langue.definir(choixLangue || langue.PAR_DEFAUT);
  document.title = trf("Analyseur de speedflip {version}", { version: versionComplete() });
  await sauvegarde.stockage.ouvrir();
  const { conf, erreur } = cfg.charger();
  const source = new SourceManette();
  const app = new Application(conf, source, chargerEtat().mode_match, choixLangue === null);
  if (erreur) app.dire(erreur, 12);

  panneau.options.pied = false;
  const basculerPleinEcran = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => app.dire(tr("Plein écran refusé par le navigateur.")));
  };
  const ui = new Interface(app, { pleinEcran: basculerPleinEcran });

  redimensionner();
  new ResizeObserver(redimensionner).observe(scene);

  // --- clavier : tous les raccourcis de l'appli Windows restent actifs ---
  const TOUCHES_PAGE = new Set([" ", "tab", "arrowleft", "arrowright", "arrowup", "arrowdown", "backspace"]);
  window.addEventListener("keydown", (ev) => {
    activerAudio();
    if (ui.dialogueOuvert() || ui.menuOuvert()) return;
    const cible = ev.target;
    if (cible instanceof HTMLElement && cible.closest("input, select, textarea")) return;
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const key = ev.key === "Enter" ? "enter" : ev.key.toLowerCase();
    if (TOUCHES_PAGE.has(key)) ev.preventDefault();
    if (ev.repeat && !key.startsWith("arrow")) return;
    if (!app.ecran_plein) {
      if (key === "t") return basculerPleinEcran();
      if (key === "v") {
        ev.preventDefault();
        return ui.parametres.ouvrir();
      }
      if (key === "?" || key === "f1") {
        ev.preventDefault();
        return ui.ouvrirRaccourcis();
      }
    }
    app.touche(key);
  });
  document.addEventListener("fullscreenchange", () => { app.plein_ecran = Boolean(document.fullscreenElement); });

  // --- souris ---
  canvas.addEventListener("mousedown", (ev) => {
    activerAudio();
    if (ev.button !== 0) return;
    const pos = versLogique(ev);
    if (app.ecran_touches !== null && app.ecran_langue === null && app.presentation === null) app.ecran_touches.clic(pos);
    else app.clic(pos);
  });
  canvas.addEventListener("mousemove", (ev) => { app.souris = versLogique(ev); });
  document.addEventListener("mousedown", activerAudio);

  // --- import des sessions de l'appli Windows (glisser-déposer des .jsonl) ---
  window.addEventListener("dragover", (ev) => ev.preventDefault());
  window.addEventListener("drop", (ev) => {
    ev.preventDefault();
    ui.importer([...(ev.dataTransfer?.files || [])]);
  });

  // --- boucle ---
  const boucle = () => {
    try {
      app.mettreAJour();
      app.dessiner(ctx, polices, logique[0], logique[1]);
      ui.maj();
      if (app.export_demande) {
        app.export_demande = false;
        exporterImage(app);
      }
    } catch (e) {
      console.error(e);
      afficherErreur(e);
      return;
    }
    requestAnimationFrame(boucle);
  };
  requestAnimationFrame(boucle);
}

function exporterImage(app) {
  const t = app.montree();
  const nom = sauvegarde.nomImage(t !== null ? t.numero : null);
  canvas.toBlob((blob) => {
    if (!blob) {
      app.dire(tr("Export impossible."));
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = nom;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    app.dire(trf("Image téléchargée : {nom}", { nom }));
  }, "image/png");
}

function afficherErreur(e) {
  const div = document.getElementById("plantage");
  div.hidden = false;
  div.querySelector("pre").textContent = `${versionComplete()}\n${e?.stack || e}`;
}

demarrer().catch(afficherErreur);
