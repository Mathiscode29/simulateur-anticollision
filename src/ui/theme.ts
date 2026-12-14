/**
 * Identité graphique (V2.3) : polices et teintes communes aux écrans dessinés en canvas.
 * Les polices sont embarquées (src/ui/fonts, licence SIL OFL 1.1) : aucun appel réseau, fonctionnement hors ligne.
 */
/** Chiffres et inscriptions d'instrument : chasse fixe, zéro barré, lisible en petit. */
export const MONO = '"IBM Plex Mono",ui-monospace,Menlo,Consolas,monospace';
/** Libellés : linéale semi-condensée, de type signalétique industrielle. */
export const SANS = '"Barlow Semi Condensed","Arial Narrow",system-ui,sans-serif';

/** Pictogrammes au trait (24 × 24), dessinés pour le simulateur : pas d'émoji, rendu identique sur tous les systèmes. */
export const ICONS: Record<string, string> = {
  play: '<svg class="ico f" viewBox="0 0 24 24"><path d="M7 4.5v15L19.5 12z"/></svg>',
  pause: '<svg class="ico f" viewBox="0 0 24 24"><path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z"/></svg>',
};
/** Remplace le pictogramme d'un bouton seulement s'il change (appelé à chaque rafraîchissement de l'interface). */
export function setIcon(el: HTMLElement, name: string): void {
  if (el.dataset.ic === name) return;
  el.dataset.ic = name;
  el.innerHTML = ICONS[name];
}
