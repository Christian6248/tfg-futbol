import { HttpRequest, HttpResponse } from '@angular/common/http';
import { of } from 'rxjs';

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
    const guardados = JSON.parse(localStorage.getItem(KEY) || 'null');
    return Array.isArray(guardados) ? guardados : ['demo-ana', 'demo-marcos'];
  } catch { return ['demo-ana', 'demo-marcos']; }
}
const actividad = [
  { id: 'demo-feed-1', autor: perfiles[0].nickname, id_usuario: perfiles[0].id_usuario, id_partido: 9001,
    jornada: 38, estado: 2, fecha: '2026-05-24', updated_at: '2026-05-25T18:30:00Z', local: 'Atlético Norte', visitante: 'Unión Azul',
    logo_local: escudoEjemplo('AN', '#245a96'), logo_visitante: escudoEjemplo('UA', '#267d67'),
    goles_local: 2, goles_visitante: 1, nota_partido: 8, nota_arbitro: 7,
    mvp: { id_participacion: 900100, nombre: 'Álex Vega' },
    jugadores: ['Álex Vega','Dani Soler','Hugo Ríos','Pablo Costa','Leo Martín','Mario Gil','Adrián Cruz','Nico León','Iván Prado','Diego Luna','Lucas Rey']
      .map((nombre, i) => ({ nombre, nota: Math.max(5, 9 - Math.floor(i / 2)) })) },
  { id: 'demo-feed-2', autor: perfiles[1].nickname, id_usuario: perfiles[1].id_usuario, id_partido: 9002,
    jornada: 38, estado: 2, fecha: '2026-05-25', updated_at: '2026-05-25T16:00:00Z', local: 'Deportivo Sierra', visitante: 'Sporting Río',
    logo_local: escudoEjemplo('DS', '#a0502b'), logo_visitante: escudoEjemplo('SR', '#64549a'),
    goles_local: 1, goles_visitante: 1, nota_partido: 7, nota_arbitro: 8, mvp: null, jugadores: [] }
];

const PREVIEW_KEY = 'futvote_feed_ejemplos_seguidos_v1';
function seguidosEjemplo(): string[] {
  try {
    const guardados = JSON.parse(localStorage.getItem(PREVIEW_KEY) || 'null');
    return Array.isArray(guardados) ? guardados : perfiles.map(p => p.id_usuario);
  } catch { return perfiles.map(p => p.id_usuario); }
}

const ejemplosVista = [
  ...actividad,
  { ...actividad[0], id: 'demo-feed-3', autor: perfiles[2].nickname, id_usuario: perfiles[2].id_usuario,
    updated_at: '2026-05-25T14:10:00Z', nota_partido: 9,
    mvp: { id_participacion: 900101, nombre: 'Dani Soler' },
    jugadores: actividad[0].jugadores.map(j => ({ ...j, nota: Math.min(10, j.nota + 1) })) },
  { ...actividad[0], id: 'demo-feed-4', autor: perfiles[1].nickname, id_usuario: perfiles[1].id_usuario,
    updated_at: '2026-05-25T12:20:00Z', nota_partido: null, nota_arbitro: null, mvp: null,
    jugadores: [{ nombre: 'Dani Soler', nota: 8 }] },
  { ...actividad[1], id: 'demo-feed-5', autor: perfiles[0].nickname, id_usuario: perfiles[0].id_usuario,
    updated_at: '2026-05-25T11:10:00Z', nota_partido: null, nota_arbitro: 7, mvp: null, jugadores: [] },
  { ...actividad[1], id: 'demo-feed-6', autor: perfiles[2].nickname, id_usuario: perfiles[2].id_usuario,
    updated_at: '2026-05-25T10:00:00Z', nota_partido: null, nota_arbitro: null, mvp: null,
    jugadores: [{ nombre: 'Dani Mar2', nota: 9 }, { nombre: 'Álex Mar1', nota: 8 },
      { nombre: 'Hugo Mar3', nota: 7 }, { nombre: 'Pablo Mar4', nota: 8 }, { nombre: 'Leo Mar5', nota: 6 }] }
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
export function buscarEjemplo(texto: string) {
  return perfiles.filter(p => p.nickname.toLocaleLowerCase().includes(texto.trim().toLocaleLowerCase()))
    .map(p => ({ ...p, siguiendo: seguidosEjemplo().includes(p.id_usuario) }));
}
export function seguirEjemplo(id: string, seguir: boolean): boolean {
  const actuales = new Set(seguidosEjemplo());
  if (seguir) actuales.add(id); else actuales.delete(id);
  localStorage.setItem(PREVIEW_KEY, JSON.stringify([...actuales]));
  return actuales.has(id);
}
export function restaurarEjemplos(): void {
  localStorage.removeItem(PREVIEW_KEY);
}

export function responderSocialDemo(req: HttpRequest<unknown>, url: URL) {
  const ruta = url.pathname.replace('/api/social', '');
  const seguir = ruta.match(/^\/seguir\/([^/]+)$/);
  const ok = (datos: unknown) => of(new HttpResponse({ status: 200, body: datos }));
  if (seguir && ['POST', 'DELETE'].includes(req.method)) {
    const id = seguir[1];
    if (!perfiles.some(p => p.id_usuario === id)) return null;
    const actuales = new Set(seguidos());
    if (req.method === 'POST') actuales.add(id); else actuales.delete(id);
    localStorage.setItem(KEY, JSON.stringify([...actuales]));
    return ok({ exito: true, siguiendo: actuales.has(id) });
  }
  if (ruta === '/perfiles' && req.method === 'GET') {
    const q = (url.searchParams.get('q') || '').toLocaleLowerCase();
    return ok({ exito: true, datos: perfiles.filter(p => p.nickname.toLocaleLowerCase().includes(q))
      .map(p => ({ ...p, siguiendo: seguidos().includes(p.id_usuario) })) });
  }
  if (ruta === '/feed' && req.method === 'GET') {
    const offset = Math.max(0, Number(url.searchParams.get('offset')) || 0);
    const limite = Math.min(50, Math.max(1, Number(url.searchParams.get('limite')) || 20));
    return ok({ exito: true, datos: actividad.filter(a => seguidos().includes(a.id_usuario)).slice(offset, offset + limite) });
  }
  return null;
}
