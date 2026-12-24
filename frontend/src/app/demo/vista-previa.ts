import { ApplicationRef, effect, NgZone } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { TemaService } from '../services/tema';

const destinos: Record<string, string> = {
  feed: '/app/feed', partidos: '/app/partidos', puntuacion: '/app/votaciones/9001',
  ranking: '/app/ranking', perfil: '/app/perfil', buscar: '/app/buscar'
};

export function seccionVistaPrevia(ruta: string): string | null {
  const limpia = ruta.split(/[?#]/)[0];
  if (limpia.startsWith('/app/votaciones/')) return 'puntuacion';
  if (limpia.startsWith('/app/feed/')) return 'feed';
  return Object.keys(destinos).find(clave => destinos[clave] === limpia) ?? null;
}

interface CanalVistaPrevia {
  esPadre: (evento: MessageEvent) => boolean;
  escuchar: (receptor: (evento: MessageEvent) => void) => void;
  enviar: (mensaje: object, origen: string) => void;
  navegar: (ruta: string) => Promise<boolean>;
  rutaActual: () => string;
  temaActual: () => string;
}

function esOrigenWeb(origen: string): boolean {
  try {
    const url = new URL(origen);
    return ['http:', 'https:'].includes(url.protocol) && url.origin === origen;
  } catch { return false; }
}

/** El origen se acuerda con el padre al conectar, incluso si no hay referrer. */
export function iniciarCanalVistaPrevia(canal: CanalVistaPrevia) {
  let origen: string | null = null;
  const enviar = (mensaje: object) => { if (origen) canal.enviar(mensaje, origen); };
  const publicarRuta = (ruta: string) => {
    const seccion = seccionVistaPrevia(ruta);
    if (seccion) enviar({ tipo: 'futvote:vista-previa:seccion', seccion });
  };
  const publicarTema = () => enviar({ tipo: 'futvote:vista-previa:tema', tema: canal.temaActual() });

  canal.escuchar(evento => {
    if (!canal.esPadre(evento) || !esOrigenWeb(evento.origin)) return;
    const mensaje = evento.data;
    if (mensaje?.tipo === 'futvote:vista-previa:conectar') {
      if (origen && origen !== evento.origin) return;
      origen = evento.origin;
      enviar({ tipo: 'futvote:vista-previa:lista' });
      publicarTema();
      return;
    }
    if (evento.origin !== origen || mensaje?.tipo !== 'futvote:vista-previa:navegar' ||
      typeof mensaje.seccion !== 'string' || !Object.hasOwn(destinos, mensaje.seccion)) return;
    const confirmar = () => enviar({
      tipo: 'futvote:vista-previa:navegada', solicitud: mensaje.solicitud,
      seccion: seccionVistaPrevia(canal.rutaActual())
    });
    void canal.navegar(destinos[mensaje.seccion]).then(confirmar, confirmar);
  });
  return { publicarRuta, publicarTema };
}

/** Solo intercambia órdenes de navegación entre la landing y su vista previa. */
export function conectarVistaPrevia(app: ApplicationRef, base: string): void {
  if (window.parent === window) return;
  const router = app.injector.get(Router);
  const zona = app.injector.get(NgZone);
  const tema = app.injector.get(TemaService);
  const canal = iniciarCanalVistaPrevia({
    esPadre: evento => evento.source === window.parent,
    escuchar: receptor => window.addEventListener('message', receptor),
    enviar: (mensaje, origen) => window.parent.postMessage(mensaje, origen),
    navegar: ruta => zona.run(() => router.navigateByUrl(
      document.documentElement.classList.contains('vista-elementos') ? ruta + '?presentacion=elementos' : ruta
    )),
    rutaActual: () => router.url,
    temaActual: () => tema.tema()
  });
  document.addEventListener('click', event => {
    const enlace = (event.target as Element | null)?.closest('a[href]');
    if (!enlace) return;
    const url = new URL(enlace.getAttribute('href')!, window.location.href);
    if (url.origin !== window.location.origin || !url.pathname.startsWith(base)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
  router.events.pipe(filter((evento): evento is NavigationEnd => evento instanceof NavigationEnd))
    .subscribe(evento => canal.publicarRuta(evento.urlAfterRedirects));
  effect(() => canal.publicarTema(), { injector: app.injector });
}
