// Numéro de version, affiché dans le titre et en bas à droite de la page.
// Version web : suit l'appli Windows avec le suffixe « web ». 1.4.0 = aide de première visite
// (présentation + infobulles), faite d'abord sur le web ; l'appli Windows la recevra en 1.4.0.

export const VERSION = "1.4.0-web";

export function versionComplete() {
  return `v${VERSION}`;
}
