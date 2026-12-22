import { TemaService } from './tema';

describe('TemaService', () => {
  it('aplica el tema oscuro solo dentro de la aplicación', () => {
    const documento = document.implementation.createHTMLDocument();
    const tema = new TemaService(documento);
    tema.alternar();
    expect(documento.documentElement.hasAttribute('data-app-theme')).toBeFalse();
    tema.actualizarRuta(true);
    expect(documento.documentElement.getAttribute('data-app-theme')).toBe('dark');
    tema.actualizarRuta(false);
    expect(documento.documentElement.hasAttribute('data-app-theme')).toBeFalse();
    tema.actualizarRuta(true);
    tema.alternar();
    expect(documento.documentElement.hasAttribute('data-app-theme')).toBeFalse();
  });
});
