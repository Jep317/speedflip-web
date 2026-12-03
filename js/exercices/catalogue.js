// Liste des exercices, dans l'ordre des cartes (touches 1 à 4).

import { Apercu } from "./base.js";
import { Calque } from "./calque.js";
import { FeuVert } from "./feu_vert.js";
import { Metronome } from "./metronome.js";
import { PoseSauteTire } from "./pose_saute_tire.js";

export const EXERCICES = [
  ["feu_vert", "Feu vert", "Le timing de l'appui : saute quand la zone diagonale s'allume, stick posé et stable."],
  ["pose_saute_tire", "Pose, saute, tire", "Séparer les temps : diagonale, pause, 2e saut, et seulement ensuite le cancel."],
  ["metronome", "Métronome", "Le rythme : boost, saut, flip, tirer, sur 4 temps qui accélèrent."],
  ["calque", "Calque", "La forme de la trajectoire : suis un tracé idéal du stick en fantôme."],
];

export const PHRASES_AVANCE = {
  feu_vert: "Avancé : la zone s'allume dès que le stick y entre. Saute en passant, sans t'arrêter.",
  pose_saute_tire: "Avancé : plus de pause. Passe par la diagonale, saute dans la zone, puis tire.",
  metronome: "Avancé : le rythme, et le flip (temps 3) doit partir dans la zone diagonale.",
  calque: "Avancé : la forme du tracé, appui n'importe où dans la zone diagonale.",
};

const CLASSES = { feu_vert: FeuVert, pose_saute_tire: PoseSauteTire, metronome: Metronome, calque: Calque };

export function disponible(cle) {
  return cle in CLASSES;
}

export function creer(cle, conf) {
  const [, nom, phrase] = EXERCICES.find((x) => x[0] === cle);
  if (cle in CLASSES) {
    const ex = new CLASSES[cle](conf);
    ex.nom = nom;
    ex.phrase = phrase;
    return ex;
  }
  return new Apercu(conf, cle, nom, phrase);
}
