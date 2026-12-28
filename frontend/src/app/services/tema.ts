import { almacenamiento } from './almacenamiento';
import { DOCUMENT } from '@angular/common';
import { Inject, Injectable, signal } from '@angular/core';
import { CATALOGO_TEMAS, PREFERENCIAS_INICIALES, PreferenciasPersonalizacion } from '../utils/catalogo-personalizacion';

type Tema = 'claro' | 'oscuro';

@Injectable({ providedIn: 'root' })
export class TemaService {
  private readonly clave = 'futvote_tema';
  readonly tema = signal<Tema>('claro');
  readonly preferencias = signal<PreferenciasPersonalizacion>({ ...PREFERENCIAS_INICIALES });
  private enAplicacion = false;

  constructor(@Inject(DOCUMENT) private documento: Document) {
    try {
      if (this.documento.defaultView && almacenamiento().getItem(this.clave) === 'oscuro') {
        this.tema.set('oscuro'); this.preferencias.set({ ...PREFERENCIAS_INICIALES, tema: 'oscuro' });
      }
    } catch { /* La preferencia puede estar bloqueada por el navegador. */ }
  }

  actualizarRuta(enAplicacion: boolean): void {
    this.enAplicacion = enAplicacion;
    this.aplicar();
  }

  alternar(): void {
    this.establecer({ ...this.preferencias(), tema: this.tema() === 'claro' ? 'oscuro' : 'claro' });
  }

  establecer(preferencias: PreferenciasPersonalizacion): void {
    this.preferencias.set({ ...preferencias });
    const tema = CATALOGO_TEMAS.find(t => t.id === preferencias.tema)?.oscuro ? 'oscuro' : 'claro';
    this.tema.set(tema);
    try { if (this.documento.defaultView) almacenamiento().setItem(this.clave, tema); } catch { /* Guardado opcional. */ }
    this.aplicar();
  }

  private aplicar(): void {
    const raiz = this.documento.documentElement;
    if (this.enAplicacion && this.tema() === 'oscuro') raiz.setAttribute('data-app-theme', 'dark');
    else raiz.removeAttribute('data-app-theme');
    for (const [atributo, valor] of Object.entries({
      'data-app-palette': this.preferencias().tema, 'data-field': this.preferencias().campo, 'data-ornament': this.preferencias().adorno
    })) {
      if (this.enAplicacion) raiz.setAttribute(atributo, valor);
      else raiz.removeAttribute(atributo);
    }
  }
}
