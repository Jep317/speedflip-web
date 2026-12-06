// Numéro de version, affiché dans le titre et en bas à droite de la page.
// Version web : suit l'appli Windows avec le suffixe « web ». 1.4.0 = aide de première visite
// (présentation + infobulles), faite d'abord sur le web ; l'appli Windows la recevra en 1.4.0.
// 1.4.1 = infobulles sur Session, Exercices et chaque exercice, avec démos.
// 1.4.2 = mode Match expliqué (page de présentation, infobulles, visite à son 1er usage).
// 1.4.3 = repères des sauts sur le cercle : pastille ① blanche (1er saut) et ② jaune (2e saut).
// 1.5.0 = panneau de la tentative clarifié : une jauge de réussite par critère (verte quand
// c'est bon) avec sa correction en quelques mots, présentation Liste ou Tuiles, mesures
// détaillées repliées ; chronologie masquable (bouton, touche J).

export const VERSION = "1.5.0-web";

export function versionComplete() {
  return `v${VERSION}`;
}
