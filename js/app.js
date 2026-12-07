// Application : cercle du stick, détection des tentatives, panneau (port de app.py).
// Raccourcis : [Espace] revenir au direct, [C] assigner les touches, [D] vue brute,
// [T] plein écran, [V] réglages, [L] langue.

import * as chronologie from "./chronologie.js";
import * as jauges from "./jauges.js";
import * as panneau from "./panneau.js";
import * as rapport from "./rapport.js";
import * as sauvegarde from "./sauvegarde.js";
import * as vueHistorique from "./vue_historique.js";
import * as vueRapport from "./vue_rapport.js";
import * as vueSession from "./vue_session.js";
import * as vueStick from "./vue_stick.js";
import * as ses from "./session.js";
import * as tch from "./touches.js";
import * as vueExercices from "./exercices/vue.js";
import { analyser, classer, estCandidat, suivreEcartees } from "./analyse.js";
import { DOUBLE_SAUT, FLIP, Detecteur } from "./detection.js";
import { CompteARebours, Ralenti, progressionObjectif } from "./entrainement.js";
import { EcranAssignation } from "./ecran_touches.js";
import { EcranLangue } from "./ecran_langue.js";
import { EcranPresentation } from "./ecran_presentation.js";
import { VISITES, Visite } from "./visite.js";
import * as aide from "./aide.js";
import * as cfg from "./config.js";
import * as langue from "./langue.js";
import { tr, trf, trn } from "./langue.js";
import { ModeExercices } from "./exercices/mode.js";
import { FOND, JAUNE, LIGNE, PANNEAU, ROUGE, TEXTE, TEXTE_DOUX, VERT, Rect, draw, texte } from "./theme.js";
import { versionComplete } from "./version.js";
import { Sons } from "./exercices/son.js";
import { fx, sx } from "./outils.js";

const ONGLETS = [["tentative", "Tentative"], ["session", "Session"], ["exercices", "Exercices"]];
const LATENCE_S = 0.02;
const CLE_ETAT = "speedflip_etat";

export const maintenant = () => performance.now() / 1000;

export function chargerEtat() {
  try {
    return { mode_match: null, ...JSON.parse(localStorage.getItem(CLE_ETAT) || "{}") };
  } catch {
    return { mode_match: null };
  }
}

export function sauverEtat(modeMatch) {
  try {
    localStorage.setItem(CLE_ETAT, JSON.stringify({ mode_match: modeMatch }));
  } catch { /* rien */ }
}

export class Application {
  constructor(conf, source, modeMatch = null, demanderLangue = false) {
    this.conf = conf;
    this.mode_match = modeMatch === null ? conf.match.mode === "match" : modeMatch;
    this.source = source;
    this.assignation = tch.charger();
    this.detecteur = new Detecteur(conf);
    this.historique = [];
    this.affichee = null;
    this.derniere_comptee = null;
    this.dernier = null;
    this.ecran_touches = null;
    this.vue_brute = false;
    this.intervalle_ms = null;
    this.onglet = "tentative";
    this.exercices = new ModeExercices(conf);
    this.exercices.fournir_meilleure = () => this.bilan().meilleure;
    this.enregistreur = new sauvegarde.Enregistreur(conf);
    this.catalogue = new sauvegarde.Catalogue(conf);
    this.numero_serie = 1;
    this.revue = null;
    this.vue_historique = false;
    this.selection_historique = null;
    this._lignes_historique = [];
    this.export_demande = false;
    this.message = null;
    this.ecartee = null;                // en match : raison du dernier essai écarté (texte)
    this._suite_ecartees = [0, null, null];   // essais écartés d'affilée (nombre, t1 du dernier, raison)
    this.compte = new CompteARebours(conf);
    this.ralenti = null;
    this.objectif_actif = conf.entrainement.objectif_serie > 0;
    this.objectifs_atteints = 0;
    this.debut_match = 0;
    this.rapport = null;
    this.rapport_tentatives = [];
    this.vue_rapport = false;
    this._retour_prec = false;
    this.debut_serie = 0;
    this.fantome_actif = Boolean(conf.affichage.fantome);
    this.details_ouverts = false;      // fenêtre des mesures détaillées du panneau
    this._details_de = null;
    this._onglets_rects = {};
    this._bilan_cle = null;
    this._bilan = new ses.Bilan();
    this._mesure_intervalle_t = 0;
    this.souris = [-1, -1];
    this.plein_ecran = false;
    // true : onglets et messages affichés par la barre HTML (interface.js), pas dans le canvas.
    this.barre_externe = false;
    if (this.assignation === null) this.ouvrirAssignation();
    this.ecran_langue = null;          // choix de la langue (1re visite seulement, puis [L], menu, Paramètres)
    this.presentation = null;          // aide : présentation en 4 pages (avant les touches)
    this.visite = null;                // aide : infobulles sur les panneaux de l'onglet Tentative
    this.aide_etat = aide.charger();   // ce qui a déjà été vu
    this._aide_active = aide.active(conf);
    this._zones = {};                  // panneaux du dernier dessin (cibles des infobulles)
    if (demanderLangue) this.ouvrirLangue();
  }

  // --- aide de première visite ----------------------------------------------------
  /** Remet l'aide à zéro : la présentation puis la visite se rouvrent (Paramètres › Aide, menu « ⋯ »). */
  revoirAide() {
    if (!aide.active(this.conf)) aide.ecrireActif(this.conf, true);
    this._aide_active = true;
    this.aide_etat = { ...this.aide_etat, presentation_vue: false, visites: {} };
    aide.sauver(this.aide_etat);
    this.visite = null;
  }

  /** « Ne plus afficher l'aide » : [aide] actif = false dans la configuration. */
  desactiverAide() {
    aide.ecrireActif(this.conf, false);
    this._aide_active = false;
    this.presentation = null;
    this.visite = null;
  }

  _finirVisite() {
    const nePlus = this.visite !== null && this.visite.ne_plus_afficher;
    if (this.visite !== null) {
      this.aide_etat = { ...this.aide_etat, visites: { ...this.aide_etat.visites, [this.visite.lieu]: true } };
      aide.sauver(this.aide_etat);
    }
    this.visite = null;
    if (nePlus) this.desactiverAide();
    // les appuis faits pendant la visite ne sont pas des tentatives
    const brut = this.source.dernier();
    const e = brut ? tch.versEntree(brut, this.assignation, this.conf) : null;
    this.detecteur = new Detecteur(this.conf);
    this.detecteur._saut_precedent = Boolean(e !== null && e.saut);
    if (this.onglet === "exercices") this.exercices.entrer(Boolean(e !== null && e.saut), true);
  }

  _marquerVu(cle) {
    this.aide_etat = { ...this.aide_etat, [cle]: true };
    aide.sauver(this.aide_etat);
  }

  /** Ouvre la présentation ou la visite si l'aide est active et qu'elles n'ont pas été vues. */
  _ouvrirAide() {
    if (!aide.active(this.conf) || this.ecran_langue !== null) return;
    if (this.presentation === null && !this.aide_etat.presentation_vue) {
      this.presentation = new EcranPresentation(this.conf, this.assignation, this.source.dernier());
      return;
    }
    const lieu = this._lieuAide();
    if (this.visite === null && this.presentation === null && this.ecran_touches === null && lieu !== null
      && !this.aide_etat.visites[lieu] && this._zones_lieu === lieu) {
      this.visite = new Visite(this.conf, this.assignation, this.source.dernier(), lieu, this._zones);
    }
  }

  /** Écran affiché, pour sa visite guidée : tentative, session, exercices, ou la clé d'un exercice. */
  _lieuAide() {
    if (this.onglet === "tentative") {
      if (this.revue !== null) return null;
      // la visite du mode Match vient après celle de l'onglet (et seulement en mode Match)
      return this.mode_match && this.aide_etat.visites.tentative ? "match" : "tentative";
    }
    if (this.onglet === "session") return this.vue_historique || this.vue_rapport ? null : "session";
    const ex = this.exercices.courant;
    if (ex === null) return "exercices";
    return ex.disponible && ex.cle in VISITES ? ex.cle : null;
  }

  ouvrirLangue() {
    this.ecran_langue = new EcranLangue(this.conf, this.assignation, langue.actuelle(), this.source.dernier());
  }

  /** Un écran plein (langue ou touches) est-il ouvert ? */
  get ecran_plein() {
    return this.ecran_langue !== null || this.presentation !== null || this.ecran_touches !== null;
  }

  ouvrirAssignation() {
    this.ecran_touches = new EcranAssignation(this.conf, this.source.dernier(), this.assignation);
  }

  /** Écran des touches en attente derrière la langue ou la présentation : la manette déjà vue
   * lui donne son repos, pour que l'appui qui ferme l'écran ne compte pas comme une touche
   * (seul le tout 1er appui de la manette, qui la fait apparaître, compte directement). */
  _reposTouches() {
    if (this.ecran_touches !== null && this.ecran_touches.repos === null && this.source.dernier() !== null) {
      this.ecran_touches.repos = this.source.dernier();
      this.ecran_touches.attente_relache = true;
    }
  }

  mettreAJour() {
    const nouveaux = this.source.prendreNouveaux();
    if (this.ecran_langue !== null) {
      for (const ech of nouveaux) this.ecran_langue.traiter(ech);
      this._reposTouches();
      if (this.ecran_langue.termine) {
        this.ecran_langue = null;
        if (this.ecran_touches !== null) this.ecran_touches.attente_relache = true;   // l'appui qui a validé n'est pas une touche
        this._ouvrirAide();
      }
      return;
    }
    this._ouvrirAide();
    if (this.presentation !== null) {
      for (const ech of nouveaux) this.presentation.traiter(ech);
      this._reposTouches();
      if (this.presentation.termine) {
        const nePlus = this.presentation.ne_plus_afficher;
        this.presentation = null;
        this._marquerVu("presentation_vue");
        if (nePlus) this.desactiverAide();
        if (this.ecran_touches !== null) this.ecran_touches.attente_relache = true;
      }
      return;
    }
    if (this.ecran_touches !== null) {
      for (const ech of nouveaux) this.ecran_touches.traiter(ech);
      if (this.ecran_touches.repos === null) this.ecran_touches.repos = this.source.dernier();
      this.ecran_touches.verifierRelache(this.source.dernier());
      if (this.ecran_touches.termine) {
        this.assignation = this.ecran_touches.resultat;
        tch.sauver(this.assignation, this.source.info.nom);
        this.ecran_touches = null;
        this.detecteur = new Detecteur(this.conf);
      } else if (this.ecran_touches.annule) {
        this.ecran_touches = null;
        if (this.assignation === null) this.assignation = { ...tch.TOUCHES_PAR_DEFAUT };
      }
      return;
    }
    if (this.visite !== null) {
      // pendant la visite, la manette sert à naviguer : rien n'est analysé
      for (const ech of nouveaux) this.visite.traiter(ech);
      if (this.visite.termine) this._finirVisite();
      return;
    }

    let terminees = [];
    let exercices = this.onglet === "exercices";
    for (const ech of nouveaux) {
      const e = tch.versEntree(ech, this.assignation, this.conf);
      if (e !== null) this.dernier = e;
      const retour = this._retourAppuye(ech);
      const frontRetour = retour && !this._retour_prec;
      this._retour_prec = retour;
      if (exercices) {
        this.exercices.traiter(ech, e);
        if (this.exercices.demande_onglet_suivant) {
          this.exercices.demande_onglet_suivant = false;
          if (this._retourChangeOnglet()) {
            this.ongletSuivant();
            exercices = this.onglet === "exercices";
          }
        }
        continue;
      }
      if (frontRetour && this._retourChangeOnglet()) {
        this.ongletSuivant();
        exercices = this.onglet === "exercices";
        if (exercices) continue;
      }
      if (e !== null) {
        this.compte.entree(e);
        terminees = terminees.concat(this.detecteur.ajouter(e));
      }
    }
    const t = maintenant();
    if (exercices) {
      this.exercices.avancer(t - LATENCE_S);
      this.exercices.tic(t);
    } else {
      terminees = terminees.concat(this.detecteur.avancer(t - LATENCE_S));
      for (const son of this.compte.tic(t)) this.exercices.sons.jouer(son);
    }
    if (!this.source.info.connectee) this.dernier = null;
    for (const tt of terminees) {
      this.compte.lier(tt, t);
      classer(tt, this.conf);
      this.enregistreur.ecrire(tt, this.numero_serie, this.mode_match, this.source.info.nom);
      if ((tt.type === FLIP || tt.type === DOUBLE_SAUT) && this._compte(tt)) {
        this.revue = null;
        this.ralenti = null;
        this.ecartee = null;
        this._suite_ecartees = [0, null, null];
      } else if (this.mode_match) {
        this._signalerEcartee(tt);
      }
    }
    this.historique.push(...terminees);
    this._verifierObjectif(terminees);
    if (t - this._mesure_intervalle_t > 1.0) {
      this._mesure_intervalle_t = t;
      const mesure = this.source.intervalleRapportsMs();
      if (mesure !== null) this.intervalle_ms = mesure;
    }

    const c = this.detecteur.courante;
    if (c !== null && c.t2 !== null && this._compte(c, true)) this.affichee = c;
    for (const tt of terminees) {
      if ((tt.type === FLIP || tt.type === DOUBLE_SAUT) && this._compte(tt)) {
        this.affichee = tt;
        this.derniere_comptee = tt;
      } else if (tt === this.affichee) {
        this.affichee = this.derniere_comptee;
      }
    }
  }

  /** Mode match : essais de speedflip écartés d'affilée signalés avec leur raison (sinon l'écran reste muet). */
  _signalerEcartee(t) {
    let raison;
    [this._suite_ecartees, raison] = suivreEcartees(this._suite_ecartees, t, this.conf);
    if (raison === null) return;
    this.ecartee = raison;
    this.dire(trf("Essai écarté (mode Match) : {raison}. Sans le jeu, passe en Entraînement [M].", { raison }), 6.0);
  }

  _compte(t, enCours = false) {
    if (!this.mode_match) return true;
    if (enCours) return estCandidat(t, this.conf, true);
    return t.candidat;
  }

  montree() {
    if (this.revue !== null) return this.revue.tentatives[this.revue.index];
    return this.affichee;
  }

  dernierePourPanneau() {
    if (this.revue !== null) return this.montree();
    const c = this.detecteur.courante;
    if (c !== null && ((c.t2 === null && !this.mode_match) || (c.t2 !== null && this._compte(c, true)))) return c;
    return this.affichee;
  }

  serie() {
    return ses.retenues(this.historique.slice(this.debut_serie), this.mode_match);
  }

  bilan() {
    const cle = `${this.historique.length}|${this.debut_serie}|${this.mode_match}`;
    if (cle !== this._bilan_cle) {
      this._bilan_cle = cle;
      this._bilan = ses.bilan(this.serie(), this.conf);
    }
    return this._bilan;
  }

  precedentes() {
    const n = Math.trunc(this.conf.jauges.historique);
    if (n <= 0) return [];
    if (this.revue !== null) return this.revue.tentatives.slice(0, this.revue.index).slice(-n);
    return this.serie().filter((t) => t !== this.affichee).slice(-n);
  }

  /** Montre une tentative de la série (ou de la revue en cours), comme avec ←/→. */
  montrer(t) {
    if (this.revue === null || !this.revue.tentatives.includes(t)) {
      const liste = this.serie();
      if (!liste.includes(t)) return;
      this.revue = { titre: "Série en cours", tentatives: liste, index: liste.indexOf(t) };
    } else this.revue.index = this.revue.tentatives.indexOf(t);
    this.ralenti = null;
  }

  /** Pastilles du panneau : tentatives analysées de la revue en cours, sinon de la série. */
  _pastilles() {
    const src = this.revue !== null ? this.revue.tentatives : this.serie();
    return src.filter((t) => (t.type === FLIP || t.type === DOUBLE_SAUT) && t.analyse !== null);
  }

  parcourir(pas) {
    if (this.revue === null) {
      const liste = this.serie();
      if (!liste.length) return;
      const i = liste.includes(this.affichee) ? liste.indexOf(this.affichee) : liste.length;
      this.revue = { titre: "Série en cours", tentatives: liste, index: i };
    }
    const r = this.revue;
    r.index = Math.max(0, Math.min(r.tentatives.length - 1, r.index + pas));
    this.ralenti = null;
  }

  ouvrirSession(resume) {
    const [, tentatives] = sauvegarde.charger(resume.chemin, this.conf);
    const liste = sauvegarde.comptees(tentatives);
    if (!liste.length) {
      this.dire(tr("Cette session ne contient aucune tentative qui compte."));
      return;
    }
    const titre = trf("Session du {date}", { date: vueHistorique.dateCourte(resume.debut) });
    this.revue = { titre, tentatives: liste, index: liste.length - 1 };
    this.changerOnglet("tentative");
  }

  _verifierObjectif(terminees) {
    const n = this.conf.entrainement.objectif_serie;
    if (!this.objectif_actif || n <= 0) return;
    const seuil = this.conf.session.seuil_reussite;
    const serie = this.serie();
    if (terminees.some((t) => t.analyse !== null && serie.includes(t) && t.analyse.score >= seuil)) {
      if (progressionObjectif(this.bilan().serie_actuelle, n) === n) {
        this.objectifs_atteints += 1;
        this.dire(trf("Objectif atteint : {n} réussites d'affilée ! (×{k})", { n, k: this.objectifs_atteints }), 5.0);
        this.exercices.sons.jouer("objectif");
      }
    }
  }

  basculerRalenti() {
    const t = this.montree();
    if (this.ralenti !== null && this.ralenti.tentative === t) this.ralenti.basculer();
    else if (t !== null && t.t_fin !== null) this.ralenti = new Ralenti(t, this.conf.entrainement.vitesse_ralenti);
    else this.dire(tr("Pas de tentative terminée à revoir au ralenti."));
  }

  pasAPas(sens) {
    const t = this.montree();
    if (t === null || t.t_fin === null) return;
    if (this.ralenti === null || this.ralenti.tentative !== t) {
      this.ralenti = new Ralenti(t, this.conf.entrainement.vitesse_ralenti);
      this.ralenti.lecture = false;
      if (sens < 0) this.ralenti.instant = this.ralenti.fin;
    }
    this.ralenti.pas(sens);
  }

  kickoffsDuMatch() {
    return this.historique.slice(this.debut_match).filter((t) => t.kickoff && t.candidat);
  }

  finDeMatch() {
    const kickoffs = this.kickoffsDuMatch();
    if (kickoffs.length) {
      const precedents = this.catalogue.rapports();
      this.rapport = rapport.construire(kickoffs, this.conf, (t) => this.enregistreur.dateDe(t), precedents);
      this.rapport_tentatives = kickoffs.filter((t) => t.analyse !== null);
      this.enregistreur.ecrireRapport(this.rapport, this.source.info.nom);
      this.debut_match = this.historique.length;
      this.dire(trn(kickoffs.length, "Rapport de match enregistré : {n} kickoff.", "Rapport de match enregistré : {n} kickoffs."));
    } else if (this.rapport === null) {
      this.dire(tr("Aucun kickoff détecté depuis le début du match (boost + accélérateur au 1er saut)."));
      return;
    }
    this.changerOnglet("session");
    this.vue_rapport = true;
    this.vue_historique = false;
  }

  dire(txt, duree = 4.0) {
    this.message = [txt, maintenant() + duree];
  }

  nouvelleSerie() {
    this.numero_serie += 1;
    this.revue = null;
    this.debut_serie = this.historique.length;
    this.affichee = null;
    this.derniere_comptee = null;
  }

  analyseDe(t) {
    if (t === null || t.t2 === null) return null;
    return t.analyse !== null ? t.analyse : analyser(t, this.conf);
  }

  // --- dessin -------------------------------------------------------------------
  dessiner(ctx, polices, l, h) {
    draw.rect(ctx, FOND, new Rect(0, 0, l, h));
    if (this.ecran_langue !== null) this.ecran_langue.dessiner(ctx, polices, l, h, this.souris);
    else if (this.presentation !== null) this.presentation.dessiner(ctx, polices, l, h, this.souris);
    else if (this.ecran_touches !== null) this.ecran_touches.dessiner(ctx, polices, l, h, this.souris);
    else {
      this._dessinerOnglet(ctx, polices, l, h);
      if (this.visite !== null) this.visite.dessiner(ctx, polices, l, h, this._zones, this.souris);
    }
    texte(ctx, polices.get(12), versionComplete(), TEXTE_DOUX, [l - 6, h - 1], "bottomright");
  }

  _dessinerOnglet(ctx, polices, l, h) {
    const marge = 12;
    const largeurInfo = Math.max(340, Math.trunc(l * 0.33));
    const zone = new Rect(marge, marge, l - largeurInfo - 3 * marge, h - 2 * marge);
    const cote = new Rect(zone.right + marge, marge, largeurInfo, h - 2 * marge);
    const hOnglets = this.barre_externe ? -8 : this._onglets(ctx, zone, polices);
    const gauche = new Rect(zone.left, zone.top + hOnglets + 8, zone.width, zone.height - hOnglets - 8);
    let zonesSession = null;
    if (this.onglet === "session" && this.vue_rapport && this.rapport !== null) {
      vueRapport.dessiner(ctx, gauche, this.conf, polices, this.rapport);
    } else if (this.onglet === "session" && this.vue_historique) {
      this._lignes_historique = vueHistorique.dessiner(ctx, gauche, this.conf, polices, this.catalogue.sessions(),
        this.selection_historique, this.enregistreur.chemin);
    } else if (this.onglet === "session") {
      zonesSession = vueSession.dessiner(ctx, gauche, this.conf, polices, this.serie(), this.bilan(), this.mode_match);
    }
    const avecChrono = this.conf.affichage.chronologie !== false;
    const hChrono = avecChrono ? Math.trunc(gauche.height * 0.33) : 0;
    const hVue = gauche.height - (avecChrono ? hChrono + marge : 0);
    const lJauges = jauges.largeurColonne(this.conf, gauche.width);
    const vue = new Rect(gauche.left, gauche.top, gauche.width - (lJauges ? lJauges + marge : 0), hVue);
    const rJauges = new Rect(vue.right + marge, gauche.top, lJauges, hVue);
    const chrono = new Rect(gauche.left, vue.bottom + marge, gauche.width, hChrono);
    const t = maintenant();
    const trainee = [];
    const montree = this.montree();
    if ((montree === null || this.onglet === "exercices") && this.dernier !== null) {
      const debut = t - this.conf.affichage.trainee_ms / 1000;
      for (const ech of this.source.depuis(debut)) {
        const e = tch.versEntree(ech, this.assignation, this.conf);
        if (e !== null) trainee.push(e);
      }
    }
    if (this.onglet === "exercices") vueExercices.dessiner(ctx, gauche, this.conf, polices, this.exercices, this.dernier, trainee, t);
    // zones des panneaux de cet écran : cibles des infobulles de l'aide
    if (this.onglet === "tentative") this._zones = { cercle: vue, jauges: lJauges ? rJauges : null, chrono: avecChrono ? chrono : null, panneau: cote };
    else if (this.onglet === "session") this._zones = zonesSession || {};
    else this._zones = { ...(this.exercices.zones_aide || {}), panneau: cote };
    this._zones_lieu = this._lieuAide();
    if (this.onglet === "tentative") {
      const fantome = this.fantome_actif ? this.bilan().meilleure : null;
      const precedentes = this.precedentes();
      const ral = this.ralenti !== null && this.ralenti.tentative === montree ? this.ralenti : null;
      if (ral !== null) {
        ral.avancer(t);
        const vueT = ral.vue();
        vueStick.dessiner(ctx, vue, this.conf, polices, vueT, [], null, ral.instant, fantome, precedentes);
        const pos = ral.position();
        if (pos !== null) {
          const [cx, cy, rayon] = vueStick.geometrieCercle(vue);
          draw.circle(ctx, JAUNE, [Math.trunc(cx + pos.x * rayon), Math.trunc(cy - pos.y * rayon)], Math.max(9, Math.floor(rayon / 16)), 3);
        }
        if (avecChrono) chronologie.dessiner(ctx, chrono, this.conf, polices, montree, t, ral.instant);
        if (lJauges) jauges.dessinerVerticales(ctx, rJauges, this.conf, polices, vueT, null, precedentes, ral.instant);
      } else {
        vueStick.dessiner(ctx, vue, this.conf, polices, montree, trainee, this.dernier, t, fantome, precedentes);
        if (avecChrono) chronologie.dessiner(ctx, chrono, this.conf, polices, montree, t);
        if (lJauges) jauges.dessinerVerticales(ctx, rJauges, this.conf, polices, montree, this.analyseDe(montree), precedentes, t);
      }
      this._dessinerCompte(ctx, vue, polices, t);
    }
    const tPanneau = this.dernierePourPanneau();
    panneau.etat.pastilles = this.onglet === "exercices" ? [] : this._pastilles();
    panneau.etat.choisie = tPanneau;
    if (tPanneau !== this._details_de) this.details_ouverts = false;   // la fenêtre se ferme quand la tentative change
    this._details_de = tPanneau;
    panneau.etat.details = this.details_ouverts;
    panneau.etat.match = this.mode_match;
    panneau.etat.ecartee = this.ecartee;
    panneau.dessiner(ctx, cote, this.source.info, polices, this.conf, this.dernier, tPanneau, this.analyseDe(tPanneau),
      this.historique.slice(this.debut_serie), this.vue_brute, this.source.dernier(), this.plein_ecran, this.intervalle_ms,
      this.mode_match, this.assignation, this.onglet === "exercices" ? vueExercices.resumePanneau(this.exercices) : null);
  }

  _dessinerCompte(ctx, vue, polices, t) {
    const txt = this.compte.affichage(t);
    if (txt === null) return;
    const p = polices.get(Math.max(60, Math.floor(vue.height / 3)), true);
    const [w, hh] = p.size(txt);
    const r = Rect.ancre(w, hh, "center", vue.center);
    draw.rect(ctx, [10, 12, 18, 190], r.inflate(60, 20));
    texte(ctx, p, txt, txt.startsWith("GO") ? VERT : TEXTE, vue.center, "center");
  }

  _infosEntrainement(t) {
    const montree = this.montree();
    if (this.ralenti !== null && this.ralenti.tentative === montree && montree !== null) {
      const r = this.ralenti;
      const modele = r.lecture ? "Ralenti ×{v} (lecture) · {ms} ms · [R] pause · [←/→] pas à pas · [Espace] direct"
        : "Ralenti ×{v} (pause) · {ms} ms · [R] pause · [←/→] pas à pas · [Espace] direct";
      return [trf(modele, { v: r.vitesse, ms: sx((r.instant - montree.t1) * 1000) }), JAUNE];
    }
    if (this.compte.actif) {
      if (this.compte.prochain !== null) return [trf("Prochain kickoff dans {s} s · [K] arrêter", { s: fx(Math.max(0, this.compte.prochain - t), 1) }), JAUNE];
      return [tr("Kickoff : 3-2-1-GO · [K] arrêter"), JAUNE];
    }
    if (this.mode_match) {
      const k = this.kickoffsDuMatch().length;
      return [trn(k, "Match : {n} kickoff · [F] fin de match (rapport)", "Match : {n} kickoffs · [F] fin de match (rapport)"), TEXTE_DOUX];
    }
    const n = this.conf.entrainement.objectif_serie;
    if (this.objectif_actif && n > 0) {
      const k = progressionObjectif(this.bilan().serie_actuelle, n);
      const barre = "●".repeat(k) + "○".repeat(n - k);
      const fait = this.objectifs_atteints ? " · " + trf("atteint ×{k}", { k: this.objectifs_atteints }) : "";
      return [trf("Objectif {n} d'affilée : {barre}", { n, barre }) + fait, k === n ? VERT : TEXTE_DOUX];
    }
    return null;
  }

  /** Ligne d'état : [texte, couleur] (série, revue, ralenti, compte à rebours, message…). */
  etatBarre() {
    const n = this.serie().length;
    let info = trn(n, "Série en cours : {n} tentative", "Série en cours : {n} tentatives");
    let coul = TEXTE_DOUX;
    let etat;
    if (this.onglet === "exercices") info = tr("Entrées non comptées dans la Session");
    else if (this.revue !== null && this.onglet === "tentative" && this.ralenti === null) {
      const r = this.revue;
      info = `${tr(r.titre)} · ${r.index + 1}/${r.tentatives.length} · [←/→] · ` + tr("[Espace] direct");
      coul = JAUNE;
    } else if (this.onglet === "tentative" && (etat = this._infosEntrainement(maintenant())) !== null) {
      [info, coul] = etat;
    }
    if (this.message !== null) {
      if (maintenant() < this.message[1]) [info, coul] = [this.message[0], JAUNE];
      else this.message = null;
    }
    if (this.enregistreur.erreur) [info, coul] = [this.enregistreur.erreur, ROUGE];
    return [info, coul];
  }

  /** Nouvelle configuration appliquée sans recharger la page (fenêtre Paramètres). */
  appliquerConf(nouvelle) {
    remplacer(this.conf, nouvelle);
    // aide réactivée dans les Paramètres : la présentation et la visite reviennent
    const aideActive = aide.active(this.conf);
    if (aideActive && !this._aide_active) this.revoirAide();
    if (!aideActive) {
      this.presentation = null;
      this.visite = null;
    }
    this._aide_active = aideActive;
    const saut = this._sautTenu();
    this.detecteur = new Detecteur(this.conf);
    this.detecteur._saut_precedent = saut;
    const compteActif = this.compte.actif;
    this.compte.arreter();
    this.compte = new CompteARebours(this.conf);
    if (compteActif && this.onglet === "tentative") this.compte.basculer(maintenant());
    this.exercices.sons = new Sons(this.conf);
    this.enregistreur.actif = Boolean(this.conf.sauvegarde?.actif ?? true);
    this.catalogue._cache.clear();
    // Les tentatives de la série sont réanalysées avec les nouveaux seuils.
    for (const t of this.historique) classer(t, this.conf);
    this._bilan_cle = null;
    if (this.ralenti !== null) this.ralenti.vitesse = this.conf.entrainement.vitesse_ralenti;
  }

  _onglets(ctx, zone, polices) {
    const p = polices.get(Math.max(15, Math.floor(zone.height / 40)), true);
    const h = p.get_linesize() + 12;
    let x = zone.left;
    this._onglets_rects = {};
    for (const [cle, libFr] of ONGLETS) {
      const lib = tr(libFr);
      const r = new Rect(x, zone.top, p.size(lib)[0] + 32, h);
      const actif = this.onglet === cle;
      draw.rect(ctx, actif ? PANNEAU : FOND, r, 0, 10);
      if (!actif) draw.rect(ctx, LIGNE, r, 1, 10);
      texte(ctx, p, lib, actif ? TEXTE : TEXTE_DOUX, r.center, "center");
      this._onglets_rects[cle] = r;
      x = r.right + 8;
    }
    const [info, coul] = this.etatBarre();
    const dispo = zone.right - 4 - (x + 8);
    let taille = Math.max(13, Math.floor(zone.height / 50));
    while (taille > 10 && polices.get(taille).size(info)[0] > dispo) taille -= 1;
    texte(ctx, polices.get(taille), info, coul, [zone.right - 4, zone.top + Math.floor(h / 2)], "midright");
    return h;
  }

  _retourAppuye(ech) {
    const b = this.conf.exercices.bouton_retour;
    return b >= 0 && b < ech.boutons.length && Boolean(ech.boutons[b]);
  }

  _retourChangeOnglet() {
    const ex = this.conf.exercices;
    if (!(ex.retour_change_onglet ?? true)) return false;
    return !this.mode_match || (ex.retour_change_onglet_en_match ?? false);
  }

  ongletSuivant() {
    const cles = ONGLETS.map(([c]) => c);
    this.changerOnglet(cles[(cles.indexOf(this.onglet) + 1) % cles.length]);
  }

  changerOnglet(cle) {
    if (cle === this.onglet) return;
    if (this.visite !== null) this._finirVisite();
    if (cle === "exercices" || this.onglet === "exercices") {
      this.detecteur = new Detecteur(this.conf);
      this.detecteur._saut_precedent = this._sautTenu();
    }
    if (cle === "exercices") this.exercices.entrer(this._sautTenu(), this._retour_prec);
    if (cle !== "tentative") this.compte.arreter();
    this.onglet = cle;
  }

  /** Change un réglage [affichage] depuis l'écran (panneau, chronologie) et le garde dans la configuration. */
  reglerAffichage(cle, valeur) {
    this.conf.affichage[cle] = valeur;
    cfg.sauverTexte(cfg.definirValeur(cfg.texteUtilisateur() || cfg.CONFIG_PAR_DEFAUT, "affichage", cle, valeur));
  }

  _sautTenu() {
    return Boolean(this.dernier !== null && this.dernier.saut);
  }

  clic(pos) {
    if (this.ecran_langue !== null) {
      this.ecran_langue.clic(pos);
      return;
    }
    if (this.presentation !== null) {
      this.presentation.clic(pos);
      return;
    }
    if (this.visite !== null) {
      this.visite.clic(pos);
      if (this.visite.termine) this._finirVisite();
      return;
    }
    for (const [cle, r] of Object.entries(this._onglets_rects)) {
      if (r.collidepoint(pos)) {
        this.changerOnglet(cle);
        return;
      }
    }
    for (const [r, action, donnee] of panneau.clics) {
      if (!r.collidepoint(pos)) continue;
      if (action === "details") this.details_ouverts = !this.details_ouverts;
      else if (action === "pastille") this.montrer(donnee);
      else if (action.startsWith("style:")) this.reglerAffichage("panneau_tentative", action.slice(6));
      return;
    }
    if (this.onglet === "exercices") this.exercices.clic(pos, this._sautTenu());
    else if (this.onglet === "session" && this.vue_historique) {
      const sessions = this.catalogue.sessions();
      for (const [r, i] of this._lignes_historique) {
        if (r.collidepoint(pos)) {
          if (this.selection_historique === i) this.ouvrirSession(sessions[i]);
          this.selection_historique = i;
          return;
        }
      }
    }
  }

  /** Touche normalisée (minuscules : "c", " ", "arrowleft", "enter", "backspace", "tab"…). */
  touche(key) {
    if (this.ecran_langue !== null) {
      this.ecran_langue.touche(key);
      return;
    }
    if (this.presentation !== null) {
      this.presentation.touche(key);
      return;
    }
    if (this.ecran_touches !== null) {
      this.ecran_touches.touche(key);
      return;
    }
    if (this.visite !== null) {
      this.visite.touche(key);
      if (this.visite.termine) this._finirVisite();
      return;
    }
    if (key === "l") {
      this.ouvrirLangue();
      return;
    }
    if (key === "escape" && this.details_ouverts) {
      this.details_ouverts = false;
      return;
    }
    if (key === " ") {
      this.affichee = null;
      this.revue = null;
      this.ralenti = null;
    } else if (key === "c") this.ouvrirAssignation();
    else if (key === "d") this.vue_brute = !this.vue_brute;
    else if (key === "tab") this.ongletSuivant();
    else if (this.onglet === "exercices" && this.exercices.touche(key, this._sautTenu())) { /* utilisée */ }
    else if ((key === "arrowleft" || key === "arrowright") && this.onglet === "tentative") {
      const sens = key === "arrowleft" ? -1 : 1;
      if (this.ralenti !== null && this.ralenti.tentative === this.montree()) this.pasAPas(sens);
      else this.parcourir(sens);
    } else if (key === "h") {
      if (this.onglet !== "session") {
        this.changerOnglet("session");
        this.vue_historique = true;
      } else {
        this.vue_historique = !this.vue_historique;
      }
      this.vue_rapport = false;
    } else if (key === "f") {
      if (this.onglet === "session" && this.vue_rapport && !this.kickoffsDuMatch().length) this.vue_rapport = false;
      else this.finDeMatch();
    } else if (this.onglet === "session" && this.vue_rapport && key === "enter") {
      if (this.rapport_tentatives.length) {
        this.revue = { titre: "Kickoffs du match", tentatives: this.rapport_tentatives, index: 0 };
        this.ralenti = null;
        this.changerOnglet("tentative");
      }
    } else if (this.onglet === "session" && this.vue_historique && (key === "arrowup" || key === "arrowdown")) {
      const n = this.catalogue.sessions().length;
      if (n) {
        const sel = this.selection_historique === null ? n - 1 : this.selection_historique;
        this.selection_historique = Math.max(0, Math.min(n - 1, sel + (key === "arrowup" ? -1 : 1)));
      }
    } else if (this.onglet === "session" && this.vue_historique && key === "enter") {
      const sessions = this.catalogue.sessions();
      if (sessions.length) {
        const sel = this.selection_historique === null ? sessions.length - 1 : this.selection_historique;
        this.ouvrirSession(sessions[Math.min(sel, sessions.length - 1)]);
      }
    } else if (key === "p") this.export_demande = true;
    else if (key === "k" && this.onglet === "tentative") this.compte.basculer(maintenant());
    else if (key === "r" && this.onglet === "tentative") this.basculerRalenti();
    else if (key === "o") this.objectif_actif = !this.objectif_actif;
    else if (key === "n") this.nouvelleSerie();
    else if (key === "g") this.fantome_actif = !this.fantome_actif;
    else if (key === "j") this.reglerAffichage("chronologie", this.conf.affichage.chronologie === false);
    else if (key === "m") {
      this.mode_match = !this.mode_match;
      sauverEtat(this.mode_match);
      this.ecartee = null;
      this._suite_ecartees = [0, null, null];
      if (this.mode_match) this.debut_match = this.historique.length;
      if (this.mode_match && this.affichee !== null && !this.affichee.candidat) {
        this.affichee = this.derniere_comptee !== null && this.derniere_comptee.candidat ? this.derniere_comptee : null;
      }
    }
  }
}

/** Copie en place (les modules gardent une référence vers le même objet de configuration). */
function remplacer(cible, source) {
  for (const [k, v] of Object.entries(source)) {
    if (v && typeof v === "object" && !Array.isArray(v) && cible[k] && typeof cible[k] === "object" && !Array.isArray(cible[k])) {
      remplacer(cible[k], v);
    } else {
      cible[k] = v;
    }
  }
}
