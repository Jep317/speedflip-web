// Numéro de version, affiché dans le titre et en bas à droite de la page.
// Version web : suit l'appli Windows (1.1.5) avec le suffixe « web ».

export const VERSION = "1.1.5-web";

export function versionComplete() {
  return `v${VERSION}`;
}
