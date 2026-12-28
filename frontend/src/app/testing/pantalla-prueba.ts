/** Comprueba los estilos reales en un documento con su propio ancho de pantalla. */
export function enPantallaDePrueba(
  elemento: HTMLElement,
  ancho: number,
  comprobar: (documento: Document, ventana: Window) => void
): void {
  const marco = document.createElement('iframe');
  marco.setAttribute('aria-hidden', 'true');
  marco.tabIndex = -1;
  marco.style.cssText = `position:fixed;left:-10000px;top:0;width:${ancho}px;height:844px;border:0`;
  document.body.appendChild(marco);
  try {
    const documento = marco.contentDocument!;
    const ventana = marco.contentWindow!;
    const css = Array.from(document.styleSheets).flatMap(hoja => {
      try { return Array.from(hoja.cssRules, regla => regla.cssText); }
      catch { return []; }
    }).join('\n');
    const estilos = documento.createElement('style');
    estilos.textContent = css;
    documento.head.appendChild(estilos);
    const raiz = documento.createElement('app-root');
    const espacio = documento.createElement('div');
    espacio.className = 'app-workspace';
    espacio.appendChild(elemento.cloneNode(true));
    raiz.appendChild(espacio);
    documento.body.appendChild(raiz);
    comprobar(documento, ventana);
  } finally {
    marco.remove();
  }
}

/** Chrome puede serializar los colores como rgba() o color(srgb ... / alfa). */
export function alfaColor(color: string): number {
  const alfa = color.match(/(?:,|\/)\s*([\d.]+)\)$/);
  return alfa ? Number(alfa[1]) : 1;
}
