import { almacenamiento, esVistaPrevia } from '../services/almacenamiento';
import { HttpRequest, HttpResponse } from '@angular/common/http';
import { of } from 'rxjs';
import { EQUIPOS_VISTA_PREVIA } from './vista-previa-equipos';
import type { EstadisticasPerfil } from '../services/social';

const perfiles = [
  { id_usuario: 'demo-ana', nickname: 'Ana de la Grada' },
  { id_usuario: 'demo-marcos', nickname: 'Marcos 90' },
  { id_usuario: 'demo-lucia', nickname: 'Lucía Fútbol' }
];
function escudoEjemplo(iniciales: string, color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M5 5h38v20c0 11-11 17-19 21C16 42 5 36 5 25Z" fill="${color}" stroke="#fff" stroke-width="2"/><text x="24" y="28" text-anchor="middle" fill="white" font-size="16" font-family="Arial" font-weight="bold">${iniciales}</text></svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}
const KEY = 'futvote_demo_seguimiento_v1';
function seguidos(): string[] {
  try {
    const guardados = JSON.parse(almacenamiento().getItem(KEY) || 'null');
    return Array.isArray(guardados) ? guardados : ['demo-ana', 'demo-marcos'];
  } catch { return ['demo-ana', 'demo-marcos']; }
}
const actividadBase = [
  { id: 'demo-feed-1', autor: perfiles[0].nickname, id_usuario: perfiles[0].id_usuario, id_partido: 9001,
    jornada: 38, estado: 2, fecha: '2026-05-24', updated_at: '2026-05-25T18:30:00Z', local: 'Atlético Norte', visitante: 'Unión Azul',
    logo_local: escudoEjemplo('AN', '#245a96'), logo_visitante: escudoEjemplo('UA', '#267d67'),
    goles_local: 2, goles_visitante: 1, nota_media: 7.8, nota_partido: 8, nota_arbitro: 7,
    mvp: { id_participacion: 900100, nombre: 'Álex Vega' },
    jugadores: ['Álex Vega','Dani Soler','Hugo Ríos','Pablo Costa','Leo Martín','Mario Gil','Adrián Cruz','Nico León','Iván Prado','Diego Luna','Lucas Rey']
      .map((nombre, i) => ({ nombre, nota: Math.max(5, 9 - Math.floor(i / 2)) })) },
  { id: 'demo-feed-2', autor: perfiles[1].nickname, id_usuario: perfiles[1].id_usuario, id_partido: 9002,
    jornada: 38, estado: 2, fecha: '2026-05-25', updated_at: '2026-05-25T16:00:00Z', local: 'Deportivo Sierra', visitante: 'Sporting Río',
    logo_local: escudoEjemplo('DS', '#a0502b'), logo_visitante: escudoEjemplo('SR', '#64549a'),
    goles_local: 1, goles_visitante: 1, nota_media: 7.5, nota_partido: 7, nota_arbitro: 8, mvp: null, jugadores: [] }
];

const actividad = esVistaPrevia() ? actividadBase.map((entrada, indice) => {
  const local = EQUIPOS_VISTA_PREVIA[indice * 2];
  const visitante = EQUIPOS_VISTA_PREVIA[indice * 2 + 1];
  return {
    ...entrada, local: local.nombre, visitante: visitante.nombre,
    logo_local: '/escudos/' + local.escudo + '.png',
    logo_visitante: '/escudos/' + visitante.escudo + '.png',
    mvp: entrada.mvp ? { ...entrada.mvp, nombre: local.jugadores[0] } : null,
    jugadores: entrada.jugadores.map((jugador, i) => ({ ...jugador, nombre: local.jugadores[i] }))
  };
}) : actividadBase;

function seguidosEjemplo(): string[] {
  return seguidos();
}

const ejemplosVista = [
  ...actividad,
  { ...actividad[0], id: 'demo-feed-3', autor: perfiles[2].nickname, id_usuario: perfiles[2].id_usuario,
    updated_at: '2026-05-25T14:10:00Z', nota_partido: 9,
    mvp: { id_participacion: 900101, nombre: actividad[0].jugadores[1].nombre },
    jugadores: actividad[0].jugadores.map(j => ({ ...j, nota: Math.min(10, j.nota + 1) })) },
  { ...actividad[0], id: 'demo-feed-4', autor: perfiles[1].nickname, id_usuario: perfiles[1].id_usuario,
    updated_at: '2026-05-25T12:20:00Z', nota_partido: null, nota_arbitro: null, mvp: null,
    jugadores: [{ nombre: actividad[0].jugadores[1].nombre, nota: 8 }] },
  { ...actividad[1], id: 'demo-feed-5', autor: perfiles[0].nickname, id_usuario: perfiles[0].id_usuario,
    updated_at: '2026-05-25T11:10:00Z', nota_partido: null, nota_arbitro: 7, mvp: null, jugadores: [] },
  { ...actividad[1], id: 'demo-feed-6', autor: perfiles[2].nickname, id_usuario: perfiles[2].id_usuario,
    updated_at: '2026-05-25T10:00:00Z', nota_partido: null, nota_arbitro: null, mvp: null,
    jugadores: [{ nombre: esVistaPrevia() ? EQUIPOS_VISTA_PREVIA[2].jugadores[1] : 'Dani Mar2', nota: 9 },
      { nombre: esVistaPrevia() ? EQUIPOS_VISTA_PREVIA[2].jugadores[0] : 'Álex Mar1', nota: 8 },
      { nombre: esVistaPrevia() ? EQUIPOS_VISTA_PREVIA[2].jugadores[2] : 'Hugo Mar3', nota: 7 },
      { nombre: esVistaPrevia() ? EQUIPOS_VISTA_PREVIA[2].jugadores[3] : 'Pablo Mar4', nota: 8 },
      { nombre: esVistaPrevia() ? EQUIPOS_VISTA_PREVIA[2].jugadores[4] : 'Leo Mar5', nota: 6 }] }
];

export function feedEjemplo() {
  return ejemplosVista.filter(a => seguidosEjemplo().includes(a.id_usuario));
}
export function comunidadEjemplo() {
  return [...ejemplosVista];
}
export function entradaEjemplo(id: string) {
  return ejemplosVista.find(a => a.id === id);
}
function decorarEjemplo(p: typeof perfiles[number]) {
  const indice = perfiles.indexOf(p);
  const club = esVistaPrevia() ? EQUIPOS_VISTA_PREVIA[indice] : null;
  const id = club?.escudo || 901 + indice;
  return { ...p, siguiendo: seguidosEjemplo().includes(p.id_usuario), mismo_club: indice === 0,
    id_equipo_favorito: id, club: { id_equipo: id, nombre: club?.nombre || ['Atlético Norte', 'Unión Azul', 'Deportivo Sierra'][indice],
      logo_url: club ? '/escudos/' + club.escudo + '.png' : escudoEjemplo(['AN','UA','DS'][indice], ['#245a96','#267d67','#a0502b'][indice]) } };
}
export function buscarEjemplo(texto: string) {
  return perfiles.filter(p => p.nickname.toLocaleLowerCase().includes(texto.trim().toLocaleLowerCase()))
    .map(decorarEjemplo);
}
export function siguiendoEjemplo() {
  return buscarEjemplo('').filter(p => p.siguiendo);
}
export function seguidoresEjemplo() {
  return buscarEjemplo('').filter(p => ['demo-ana', 'demo-lucia'].includes(p.id_usuario));
}
export function perfilEjemplo(id: string) {
  const p = perfiles.find(x => x.id_usuario === id);
  if (!p) return null;
  const perfil = decorarEjemplo(p);
  return { ...perfil, propio: false, actividad: ejemplosVista.filter(a => a.id_usuario === id), hayMas: false };
}

export function estadisticasEjemplo(id: string): EstadisticasPerfil | null {
  if (!perfiles.some(p => p.id_usuario === id)) return null;
  const entradas = ejemplosVista.filter(a => a.id_usuario === id);
  const notas = entradas.flatMap(a => a.jugadores.map(j => j.nota));
  const media = (valores: number[]) => valores.length ? Number((valores.reduce((a, b) => a + b, 0) / valores.length).toFixed(1)) : null;
  const partidos = entradas.flatMap(a => a.nota_partido == null ? [] : [a.nota_partido]);
  const arbitros = entradas.flatMap(a => a.nota_arbitro == null ? [] : [a.nota_arbitro]);
  const favorito = notas.slice(0, 6), resto = notas.slice(6);
  const a = media(favorito), b = media(resto);
  return { partidos: partidos.length, jugadores: notas.length, arbitros: arbitros.length,
    mediaPartidos: media(partidos), mediaJugadores: media(notas), mediaArbitros: media(arbitros),
    topPartidos: entradas.flatMap(e => e.nota_partido == null ? [] : [{
      id: e.id_partido, nombre: e.local + ' – ' + e.visitante, nota: e.nota_partido
    }]).sort((a, b) => b.nota - a.nota).slice(0, 3),
    topJugadores: [], topClubes: [],
    sesgo: a != null && b != null && resto.length >= 5 ? { mediaFavorito: a, mediaResto: b,
      indice: Number((a - b).toFixed(1)), etiqueta: 'Analista Neutral', votosFavorito: favorito.length, votosResto: resto.length } : null };
}
export function seguirEjemplo(id: string, seguir: boolean): boolean {
  const actuales = new Set(seguidosEjemplo());
  if (seguir) actuales.add(id); else actuales.delete(id);
  almacenamiento().setItem(KEY, JSON.stringify([...actuales]));
  return actuales.has(id);
}
export function restaurarEjemplos(): void {
  almacenamiento().removeItem(KEY);
  almacenamiento().removeItem('futvote_feed_ejemplos_seguidos_v1');
}

export function responderSocialDemo(req: HttpRequest<unknown>, url: URL) {
  const ruta = url.pathname.replace('/api/social', '');
  const seguir = ruta.match(/^\/seguir\/([^/]+)$/);
  const ok = (datos: unknown) => of(new HttpResponse({ status: 200, body: datos }));
  if (ruta === '/red/resumen' && req.method === 'GET') {
    return ok({ exito: true, datos: { seguidores: seguidoresEjemplo().length, siguiendo: siguiendoEjemplo().length } });
  }
  if (seguir && ['POST', 'DELETE'].includes(req.method)) {
    const id = seguir[1];
    if (!perfiles.some(p => p.id_usuario === id)) return null;
    return ok({ exito: true, siguiendo: seguirEjemplo(id, req.method === 'POST') });
  }
  if (ruta === '/perfiles' && req.method === 'GET') {
    const q = (url.searchParams.get('q') || '').toLocaleLowerCase();
    const datos = buscarEjemplo(q);
    const offset = Math.max(0, Number(url.searchParams.get('offset')) || 0);
    return ok({ exito: true, datos: datos.slice(offset, offset + 20), hayMas: datos.length > offset + 20 });
  }
  if (ruta === '/siguiendo' && req.method === 'GET') {
    const datos = siguiendoEjemplo();
    const offset = Math.max(0, Number(url.searchParams.get('offset')) || 0);
    return ok({ exito: true, datos: datos.slice(offset, offset + 20), total: datos.length, hayMas: datos.length > offset + 20 });
  }
  if (ruta === '/seguidores' && req.method === 'GET') {
    const datos = seguidoresEjemplo();
    const offset = Math.max(0, Number(url.searchParams.get('offset')) || 0);
    return ok({ exito: true, datos: datos.slice(offset, offset + 20), total: datos.length, hayMas: datos.length > offset + 20 });
  }
  const perfil = ruta.match(/^\/perfil\/([^/]+)$/);
  if (perfil && req.method === 'GET') {
    const datos = perfilEjemplo(perfil[1]);
    return datos ? ok({ exito: true, datos }) : null;
  }
  if (ruta === '/feed' && req.method === 'GET') {
    const offset = Math.max(0, Number(url.searchParams.get('offset')) || 0);
    const limite = Math.min(50, Math.max(1, Number(url.searchParams.get('limite')) || 20));
    const datos = url.searchParams.get('seguidos') === 'true' ? feedEjemplo() : comunidadEjemplo();
    return ok({ exito: true, datos: datos.slice(offset, offset + limite) });
  }
  return null;
}
