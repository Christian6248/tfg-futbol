import { almacenamiento } from './almacenamiento';
import { DOCUMENT } from '@angular/common';
import { Inject, Injectable, signal } from '@angular/core';

type Tema = 'claro' | 'oscuro';

@Injectable({ providedIn: 'root' })
export class TemaService {
  private readonly clave = 'futvote_tema';
  readonly tema = signal<Tema>('claro');
  private enAplicacion = false;

  constructor(@Inject(DOCUMENT) private documento: Document) {
    try {
      if (this.documento.defaultView && almacenamiento().getItem(this.clave) === 'oscuro') this.tema.set('oscuro');
    } catch { /* La preferencia puede estar bloqueada por el navegador. */ }
  }

  actualizarRuta(enAplicacion: boolean): void {
    this.enAplicacion = enAplicacion;
    this.aplicar();
  }

  alternar(): void {
    const tema = this.tema() === 'claro' ? 'oscuro' : 'claro';
    this.tema.set(tema);
    try { if (this.documento.defaultView) almacenamiento().setItem(this.clave, tema); } catch { /* Guardado opcional. */ }
    this.aplicar();
  }

  private aplicar(): void {
    const raiz = this.documento.documentElement;
    if (this.enAplicacion && this.tema() === 'oscuro') raiz.setAttribute('data-app-theme', 'dark');
    else raiz.removeAttribute('data-app-theme');
  }
}
