// Numéro de version, affiché dans le titre et en bas à droite de la page.
// Version web : suit l'appli Windows avec le suffixe « web ». 1.4.0 = aide de première visite
// (présentation + infobulles), faite d'abord sur le web ; l'appli Windows la recevra en 1.4.0.
// 1.4.1 = infobulles sur Session, Exercices et chaque exercice, avec démos.
// 1.4.2 = mode Match expliqué (page de présentation, infobulles, visite à son 1er usage).

export const VERSION = "1.4.2-web";

export function versionComplete() {
  return `v${VERSION}`;
}
