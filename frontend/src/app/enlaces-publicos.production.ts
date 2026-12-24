/** Dirección pública configurable en la etiqueta meta de index.html. */
export const LANDING_URL = document.querySelector<HTMLMetaElement>('meta[name="futvote-landing-url"]')?.content || '/';
