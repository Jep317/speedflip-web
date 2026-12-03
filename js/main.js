// Point d'entrée : canvas plein écran, boucle d'affichage, clavier / souris, réglages.

import * as cfg from "./config.js";
import * as sauvegarde from "./sauvegarde.js";
import { Application, chargerEtat } from "./app.js";
import { SourceManette } from "./entrees.js";
import { Polices } from "./theme.js";
import { activerAudio } from "./exercices/son.js";
import { versionComplete } from "./version.js";

const LARGEUR_MIN = 1000;
const HAUTEUR_MIN = 640;

const canvas = document.getElementById("ecran");
const ctx = canvas.getContext("2d");
const polices = new Polices(ctx);
let echelle = 1;
let logique = [LARGEUR_MIN, HAUTEUR_MIN];

function redimensionner() {
  const l = window.innerWidth, h = window.innerHeight;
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
  document.title = `Analyseur de speedflip ${versionComplete()}`;
  await sauvegarde.stockage.ouvrir();
  const { conf, erreur } = cfg.charger();
  const source = new SourceManette();
  const app = new Application(conf, source, chargerEtat().mode_match);
  if (erreur) app.dire(erreur, 12);

  redimensionner();
  window.addEventListener("resize", redimensionner);

  // --- clavier ---
  const TOUCHES_PAGE = new Set([" ", "tab", "arrowleft", "arrowright", "arrowup", "arrowdown", "backspace"]);
  window.addEventListener("keydown", (ev) => {
    activerAudio();
    if (document.getElementById("reglages").open) return;
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const key = ev.key === "Enter" ? "enter" : ev.key.length === 1 ? ev.key.toLowerCase() : ev.key.toLowerCase();
    if (TOUCHES_PAGE.has(key)) ev.preventDefault();
    if (ev.repeat && !key.startsWith("arrow")) return;
    if (key === "t" && app.ecran_touches === null) {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen?.().catch(() => app.dire("Plein écran refusé par le navigateur."));
      return;
    }
    if (key === "v" && app.ecran_touches === null) {
      ev.preventDefault();
      ouvrirReglages(app);
      return;
    }
    app.touche(key);
  });
  document.addEventListener("fullscreenchange", () => { app.plein_ecran = Boolean(document.fullscreenElement); });

  // --- souris ---
  canvas.addEventListener("mousedown", (ev) => {
    activerAudio();
    if (ev.button !== 0) return;
    const pos = versLogique(ev);
    if (app.ecran_touches !== null) app.ecran_touches.clic(pos);
    else app.clic(pos);
  });
  canvas.addEventListener("mousemove", (ev) => { app.souris = versLogique(ev); });

  // --- import des sessions de l'appli Windows (glisser-déposer des .jsonl) ---
  window.addEventListener("dragover", (ev) => ev.preventDefault());
  window.addEventListener("drop", async (ev) => {
    ev.preventDefault();
    const fichiers = [...(ev.dataTransfer?.files || [])].filter((f) => f.name.toLowerCase().endsWith(".jsonl"));
    if (!fichiers.length) {
      app.dire("Glisse des fichiers .jsonl (dossier sessions de l'appli Windows).");
      return;
    }
    let n = 0, s = 0, deja = 0;
    for (const f of fichiers) {
      const r = sauvegarde.importer(f.name, await f.text());
      if (r.deja) deja++;
      else { s++; n += r.n; }
    }
    app.dire(`Import : ${s} session${s > 1 ? "s" : ""}, ${n} tentative${n > 1 ? "s" : ""}` + (deja ? ` (${deja} déjà présente${deja > 1 ? "s" : ""})` : "") + ".", 6);
    app.changerOnglet("session");
    app.vue_historique = true;
    app.vue_rapport = false;
  });

  // --- boucle ---
  const boucle = () => {
    try {
      app.mettreAJour();
      app.dessiner(ctx, polices, logique[0], logique[1]);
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
      app.dire("Export impossible.");
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = nom;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    app.dire(`Image téléchargée : ${nom}`);
  }, "image/png");
}

function ouvrirReglages(app) {
  const dlg = document.getElementById("reglages");
  const zone = document.getElementById("texte-config");
  const msg = document.getElementById("message-config");
  zone.value = cfg.texteUtilisateur() || cfg.CONFIG_PAR_DEFAUT;
  msg.textContent = "";
  document.getElementById("btn-enregistrer").onclick = () => {
    const { erreur } = cfg.charger(zone.value);
    if (erreur) {
      msg.textContent = erreur.replace(" — valeurs par défaut utilisées.", "");
      msg.className = "erreur";
      return;
    }
    cfg.sauverTexte(zone.value);
    location.reload();
  };
  document.getElementById("btn-defaut").onclick = () => {
    if (!confirm("Remettre toute la configuration aux valeurs par défaut ?")) return;
    cfg.sauverTexte(null);
    location.reload();
  };
  document.getElementById("btn-fermer").onclick = () => dlg.close();
  dlg.showModal();
  zone.setSelectionRange(0, 0);
  zone.scrollTop = 0;
  app.dire("Réglages : la page se recharge pour appliquer (la série en cours repart de zéro).", 6);
}

function afficherErreur(e) {
  const div = document.getElementById("plantage");
  div.hidden = false;
  div.querySelector("pre").textContent = `${versionComplete()}\n${e?.stack || e}`;
}

demarrer().catch(afficherErreur);
