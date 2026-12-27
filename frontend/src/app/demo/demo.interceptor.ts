import { API_FUTVOTE } from '../../environments/api';
import { almacenamiento, esVistaPrevia } from '../services/almacenamiento';
import { HttpInterceptorFn, HttpResponse, HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { perfilEjemplo, responderSocialDemo } from './social-demo';
import { isDevMode } from '@angular/core';
import { EQUIPOS_VISTA_PREVIA } from './vista-previa-equipos';

const KEY = 'futvote_demo_datos_v1';
const nombresClub = esVistaPrevia()
  ? EQUIPOS_VISTA_PREVIA.map(c => c.nombre)
  : ['Atlético Norte', 'Unión Azul', 'Deportivo Sierra', 'Sporting Río'];
const colores = ['#245a96', '#267d67', '#a0502b', '#64549a'];
export const clubes = nombresClub.map((nombre, i) => ({
  id_equipo: 901 + i,
  nombre,
  logo_url: esVistaPrevia() ? '/escudos/' + EQUIPOS_VISTA_PREVIA[i].escudo + '.png' : 'data:image/svg+xml,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M5 5h38v20c0 11-11 17-19 21C16 42 5 36 5 25Z" fill="${colores[i]}"/><text x="24" y="29" text-anchor="middle" fill="white" font-size="18" font-family="Arial" font-weight="bold">${nombre.split(' ').map(n => n[0]).join('')}</text></svg>`
  )
}));
const nombres = ['Álex Vega', 'Dani Soler', 'Hugo Ríos', 'Pablo Costa', 'Leo Martín', 'Mario Gil', 'Adrián Cruz', 'Nico León', 'Iván Prado', 'Diego Luna', 'Lucas Rey'];
const posiciones = ['Goalkeeper', 'Defender', 'Defender', 'Defender', 'Defender', 'Midfielder', 'Midfielder', 'Midfielder', 'Attacker', 'Attacker', 'Attacker'];
export const jugadores = clubes.flatMap((club, c) => nombres.map((nombre, i) => ({
  id_jugador: 1000 + c * 20 + i, nombre: esVistaPrevia() ? EQUIPOS_VISTA_PREVIA[c].jugadores[i]
    : c ? nombre.split(' ')[0] + ' ' + ['Vidal', 'Mar', 'Roca'][c - 1] + (i + 1) : nombre,
  posicion: posiciones[i], id_equipo: club.id_equipo, equipo: club.nombre,
  equipo_logo: club.logo_url, notaMedia: Number((8.8 - i * .12 - c * .1).toFixed(2)), votos: 24 + i
})));
export const partidos = [[0, 1, 2, 1], [2, 3, 1, 1]].map(([a, b, golesLocal, golesVisitante], i) => ({
  id_partido: 9001 + i, jornada: 38, fecha: `2026-05-2${4 + i}T18:00:00`, estado: 2,
  id_equipo_local: clubes[a].id_equipo, id_equipo_visitante: clubes[b].id_equipo,
  goles_local: golesLocal, goles_visitante: golesVisitante, nota_media: 7.8 - i * .3,
  local: { nombre: clubes[a].nombre, logo: clubes[a].logo_url, logo_url: clubes[a].logo_url },
  visitante: { nombre: clubes[b].nombre, logo: clubes[b].logo_url, logo_url: clubes[b].logo_url }
}));
export const participaciones = partidos.flatMap(p => jugadores
  .filter(j => j.id_equipo === p.id_equipo_local || j.id_equipo === p.id_equipo_visitante)
  .map(j => ({
    id_participacion: p.id_partido * 100 + (j.id_jugador % 20) + (j.id_equipo === p.id_equipo_local ? 0 : 20), id_partido: p.id_partido,
    id_equipo: j.id_equipo, titular: true, ha_jugado: true,
    posicion_campo: j.posicion, grid: '', jugador: { id_jugador: j.id_jugador, nombre: j.nombre, posicion: j.posicion },
    goles: j.id_equipo === p.id_equipo_local
      ? (j.id_jugador % 20 === 1 ? 1 : j.id_jugador % 20 === 8 ? Math.max(0, p.goles_local - 1) : 0)
      : (j.id_jugador % 20 === 8 ? p.goles_visitante : 0),
    asistencias: j.id_jugador % 20 === 1 && j.id_equipo === p.id_equipo_local && p.goles_local > 1 ? 1 : 0,
    amarillas: j.id_jugador % 20 === 1 ? 1 : 0,
    rojas: j.id_jugador % 20 === 3 ? 1 : 0, minuto: null
  })));

export function plantillaSocialDemo(id: number) {
  const partido = partidos.find(p => p.id_partido === id);
  if (!partido) return null;
  return {
    id_equipo_local: partido.id_equipo_local, id_equipo_visitante: partido.id_equipo_visitante,
    jugadores: participaciones.filter(p => p.id_partido === id).map(p => ({
      id_participacion: p.id_participacion, id_equipo: p.id_equipo, nombre: p.jugador.nombre,
      posicion: p.posicion_campo, grid: p.grid, titular: p.titular,
      goles: p.goles, asistencias: p.asistencias, amarillas: p.amarillas, rojas: p.rojas
    }))
  };
}

interface DemoData {
  partidos: Record<string, { nota_partido: number | null; nota_arbitro: number | null; id_participacion_mvp?: number | null }>;
  jugadores: Record<string, number>;
}

function leer(key = KEY): DemoData {
  try {
    const data = JSON.parse(almacenamiento().getItem(key) || 'null');
    if (data?.partidos && data?.jugadores) return data;
  } catch { /* Se inicia una sesión de prueba limpia. */ }
  return { partidos: {}, jugadores: {} };
}
export function leerVotosDemo(): DemoData { return leer(); }
function guardar(data: DemoData, key = KEY): void { almacenamiento().setItem(key, JSON.stringify(data)); }
function ok(body: unknown) { return of(new HttpResponse({ status: 200, body })); }
function error() { return throwError(() => new HttpErrorResponse({ status: 404, error: { mensaje: 'Dato no disponible en la demo.' } })); }

function estadisticasDemo(id: string) {
  const partidosVotados: { id: number; nombre: string; nota: number; logo_url?: string | null }[] = [];
  const votos: { id: number; nombre: string; id_equipo: number; nota: number }[] = [];
  if (id === 'demo-local') {
    const data = leer();
    for (const [clave, voto] of Object.entries(data.partidos)) {
      const p = partidos.find(x => x.id_partido === Number(clave));
      if (p && voto.nota_partido != null) partidosVotados.push({ id: p.id_partido, nombre: p.local.nombre + ' – ' + p.visitante.nombre,
        nota: voto.nota_partido, logo_url: p.local.logo_url });
    }
    for (const [clave, nota] of Object.entries(data.jugadores)) {
      const p = participaciones.find(x => x.id_participacion === Number(clave));
      const j = p && jugadores.find(x => x.id_jugador === p.jugador.id_jugador);
      if (j) votos.push({ id: j.id_jugador, nombre: j.nombre, id_equipo: j.id_equipo, nota });
    }
  } else {
    const perfil = perfilEjemplo(id);
    if (!perfil) return null;
    for (const e of perfil.actividad) {
      if (e.nota_partido != null && !partidosVotados.some(p => p.id === e.id_partido))
        partidosVotados.push({ id: e.id_partido, nombre: e.local + ' – ' + e.visitante, nota: e.nota_partido, logo_url: e.logo_local });
      for (const v of e.jugadores) {
        const j = jugadores.find(x => x.nombre === v.nombre);
        if (j) votos.push({ id: j.id_jugador, nombre: j.nombre, id_equipo: j.id_equipo, nota: v.nota });
      }
    }
  }
  const media = (n: number[]) => n.length ? Number((n.reduce((a, b) => a + b, 0) / n.length).toFixed(1)) : null;
  const agrupar = (clubes: boolean) => {
    const grupos = new Map<number, { id: number; nombre: string; votos: number; suma: number; logo_url?: string | null }>();
    for (const v of votos) {
      const club = clubes ? clubesDemo(v.id_equipo) : null;
      const id = clubes ? v.id_equipo : v.id;
      const g = grupos.get(id) || { id, nombre: club?.nombre || v.nombre, logo_url: club?.logo_url, votos: 0, suma: 0 };
      g.votos++; g.suma += v.nota; grupos.set(id, g);
    }
    return [...grupos.values()].map(({ suma, ...g }) => ({ ...g, nota: Number((suma / g.votos).toFixed(1)) }))
      .sort((a, b) => b.nota - a.nota || b.votos - a.votos).slice(0, 3);
  };
  const notasArbitro = id === 'demo-local' ? Object.values(leer().partidos).map(p => p.nota_arbitro).filter(n => n != null) :
    (perfilEjemplo(id)?.actividad.map(e => e.nota_arbitro).filter((n): n is number => n != null) || []);
  return { partidos: partidosVotados.length, jugadores: votos.length, arbitros: notasArbitro.length,
    mediaPartidos: media(partidosVotados.map(p => p.nota)), mediaJugadores: media(votos.map(v => v.nota)),
    mediaArbitros: media(notasArbitro), topPartidos: partidosVotados.sort((a, b) => b.nota - a.nota).slice(0, 3),
    topJugadores: agrupar(false), topClubes: agrupar(true) };
}
function clubesDemo(id: number) { return clubes.find(c => c.id_equipo === id); }

// La demo solo responde a la API de FutVote y nunca escribe en el servidor.
export const demoInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API_FUTVOTE)) return next(req);
  const demo = almacenamiento().getItem('futvote_demo') === 'true';
  const vistaPublica = typeof window !== 'undefined' && window.location.pathname === '/probar-puntuacion';
  const vistaEjemplo = typeof window !== 'undefined' && (isDevMode() || demo) && /^\/app\/votaciones\/(9001|9002)$/.test(window.location.pathname)
    && new URLSearchParams(window.location.search).get('ejemplo') === '1';
  if (!demo && !vistaEjemplo && !vistaPublica) return next(req);
  const url = new URL(req.urlWithParams, window.location.origin);
  const path = url.pathname.replace('/api', '');
  if ((vistaEjemplo || vistaPublica) && !/^\/(partidos\/(9001|9002)(\/medias)?|votaciones\/(partido|jugadores\/masiva|usuario\/[^/]+\/partido\/(9001|9002)))$/.test(path)) {
    return error();
  }
  if (path === '/inicio' && req.method === 'GET') {
    let seguidas: number[] = [];
    try { seguidas = JSON.parse(almacenamiento().getItem('futvote_competiciones_demo') || '[]'); } catch { /* Lista vacía. */ }
    const favorito = clubes.find(c => c.id_equipo === Number(almacenamiento().getItem('id_equipo_favorito'))) || null;
    const partidoClub = favorito ? partidos.find(p => p.id_equipo_local === favorito.id_equipo || p.id_equipo_visitante === favorito.id_equipo) : null;
    const grupos = [
      ...(favorito ? [{ tipo: 'club', id: favorito.id_equipo, nombre: favorito.nombre, logo_url: favorito.logo_url,
        temporada: 2022, partidos: partidoClub ? [{ ...partidoClub, competicion_nombre: 'Liga de ejemplo' }] : [] }] : []),
      ...(seguidas.includes(140) ? [{ tipo: 'competicion', id: 140, nombre: 'Liga de ejemplo', temporada: 2022,
        partidos: partidos.filter(p => p.id_partido !== partidoClub?.id_partido), omitido: !!partidoClub }] : [])
    ];
    return ok({ exito: true, datos: { favorito, seguidas, grupos } });
  }
  if (path === '/competiciones' && req.method === 'GET') return ok({
    disponible: true, haySinAsignar: false, predeterminado: { competicion: 140, temporada: 2022 },
    competiciones: [{ id_competicion: 140, nombre: 'Liga de ejemplo', pais: 'Ejemplo', categoria: 'liga',
      temporadas: [{ temporada: 2022, fecha_inicio: null, fecha_fin: null }] }]
  });
  if (path === '/competiciones/rondas' && req.method === 'GET') return ok({
    exito: true, rondas: [{ valor: 'j:38', etiqueta: 'Jornada 38' }]
  });
  const estadisticas = path.match(/^\/social\/perfil\/([^/]+)\/estadisticas$/);
  if (estadisticas && req.method === 'GET') {
    const datos = estadisticasDemo(estadisticas[1]);
    return datos ? ok({ exito: true, datos }) : error();
  }
  if (path.startsWith('/social/')) {
    const respuesta = responderSocialDemo(req, url);
    return respuesta || error();
  }
  if (path === '/auth/login' || path === '/auth/registro') return next(req);
  if (path === '/auth/perfil' && req.method === 'PATCH') {
    const nickname = String((req.body as { nickname?: string })?.nickname || '').trim();
    if (!nickname || nickname.length > 50) return error();
    almacenamiento().setItem('nickname_usuario', nickname);
    return ok({ exito: true, usuario: { id_usuario: 'demo-local', nickname } });
  }
  const key = vistaPublica ? 'futvote_prueba_publica_v1' : vistaEjemplo ? 'futvote_feed_votos_ejemplo_v1' : KEY;
  const data = leer(key);
  if (req.method === 'POST') {
    const body = req.body as any;
    if (path === '/votaciones/partido') {
      if (body.id_participacion_mvp != null && !participaciones.some(p =>
        p.id_partido === body.id_partido && p.id_participacion === body.id_participacion_mvp)) return error();
      data.partidos[body.id_partido] = { nota_partido: body.nota_partido, nota_arbitro: body.nota_arbitro,
        id_participacion_mvp: body.id_participacion_mvp ?? null };
    } else if (path === '/votaciones/jugadores/masiva') {
      for (const voto of body.votos || []) data.jugadores[voto.id_participacion] = voto.nota;
    } else if (path === '/votaciones') {
      data.jugadores[body.id_participacion] = body.nota;
    } else if (path === '/auth/equipo-favorito') {
      if (body.id_equipo_favorito) almacenamiento().setItem('id_equipo_favorito', String(body.id_equipo_favorito));
      else almacenamiento().removeItem('id_equipo_favorito');
    } else return error();
    guardar(data, key);
    return ok({ exito: true, datos: [] });
  }
  if (req.method !== 'GET') return error();
  if (path === '/equipos') return ok({ exito: true, datos: clubes });
  if (path === '/partidos') return ok({ exito: true, datos: partidos, total: partidos.length });
  if (path === '/partidos/buscar') {
    const tipo = url.searchParams.get('tipo');
    const q = (url.searchParams.get('equipo') || '').toLowerCase();
    const contiene = (s: string) => s.toLowerCase().includes(q);
    const jornada = url.searchParams.get('jornada');
    return ok({ exito: true, datos: {
      partidos: tipo === 'partidos' || tipo === 'todos' ? partidos.filter(p => (!jornada || Number(jornada) === 38) && contiene(p.local.nombre + ' ' + p.visitante.nombre)) : [],
      equipos: tipo === 'equipos' || tipo === 'todos' ? clubes.filter(c => contiene(c.nombre)) : [],
      jugadores: tipo === 'jugadores' || tipo === 'todos' ? jugadores.filter(j => contiene(j.nombre)) : [],
      hayMas: false
    } });
  }
  const partido = path.match(/^\/partidos\/(\d+)(\/medias)?$/);
  if (partido) {
    const p = partidos.find(x => x.id_partido === Number(partido[1]));
    if (!p) return error();
    const plantilla = participaciones.filter(x => x.id_partido === p.id_partido);
    if (partido[2]) return ok({ exito: true, mediasGlobales: { mediaPartido: p.nota_media, mediaArbitro: 7, totalVotos: 24,
      mvpComunidad: { id_participacion: plantilla[0]?.id_participacion ?? null, votos: 12, empate: false } }, plantilla: plantilla.map(x => ({
      id_participacion: x.id_participacion, id_equipo: x.id_equipo, nombre: x.jugador.nombre,
      mediaNota: jugadores.find(j => j.id_jugador === x.jugador.id_jugador)?.notaMedia || 7, totalVotos: 24
    })) });
    return ok({ exito: true, datos: { ...p, participacion: plantilla } });
  }
  const previos = path.match(/^\/votaciones\/usuario\/[^/]+\/partido\/(\d+)$/);
  if (previos) {
    const id = Number(previos[1]);
    const votosJugadores: Record<string, number> = {};
    for (const p of participaciones.filter(x => x.id_partido === id)) {
      if (data.jugadores[p.id_participacion] !== undefined) votosJugadores[p.id_participacion] = data.jugadores[p.id_participacion];
    }
    return ok({ exito: true, votoGlobal: data.partidos[id] || null, votosJugadores });
  }
  if (path === '/auth/stats/demo-local') {
    return ok({ exito: true, usuario: { nickname: almacenamiento().getItem('nickname_usuario') || 'Aficionado de prueba', email: 'demo@futvote.local',
      id_equipo_favorito: Number(almacenamiento().getItem('id_equipo_favorito')) || null },
      estadisticas: { partidosVotados: Object.values(data.partidos).filter(p => p.nota_partido != null).length,
        arbitrosVotados: Object.values(data.partidos).filter(p => p.nota_arbitro != null).length, jugadoresVotados: Object.keys(data.jugadores).length },
      rankings: { partidos: [], jugadores: [], equipos: [] },
      sesgo: { mediaFavorito: 0, mediaResto: 0, indice: 0, etiqueta: 'Sin datos suficientes' } });
  }
  if (path.startsWith('/estadisticas-comunidad/')) {
    const categoria = path.split('/').pop();
    if (categoria === 'once-ideal') {
      const once = jugadores.slice(0, 11).map((j, i) => ({
        ...j, posX: [50, 18, 39, 61, 82, 26, 50, 74, 22, 50, 78][i],
        posY: [88, 70, 73, 73, 70, 48, 52, 48, 24, 18, 24][i],
        posLabel: ['POR','LI','DFC','DFC','LD','MC','MCD','MC','EI','DC','ED'][i], esMvp: i === 0
      }));
      return ok({ exito: true, jornada: 38, jornadasDisponibles: [38], onceIdeal: once, mvp: once[0] });
    }
    if (categoria === 'jugadores') {
      const pos = url.searchParams.get('posicion'), eq = url.searchParams.get('equipo');
      return ok({ exito: true, datos: jugadores.filter(j => (!pos || j.posicion === pos) && (!eq || j.equipo === eq)).slice(0, 20), equipos: nombresClub });
    }
    if (categoria === 'equipos') return ok({ exito: true, datos: clubes.map(c => ({ ...c, notaMedia: 7.8, votosEmitidos: 24 })) });
    if (categoria === 'partidos') return ok({ exito: true, datos: partidos.map(p => ({ ...p, partido: p.local.nombre + ' vs ' + p.visitante.nombre, resultado: p.goles_local + ' - ' + p.goles_visitante, notaMedia: p.nota_media, votosEmitidos: 24 })) });
    if (categoria === 'arbitros') return ok({ exito: true, datos: [{ nombre: 'Árbitro de prueba', notaMedia: 7.2, votosEmitidos: 24 }] });
  }
  if (path.startsWith('/estadisticas/')) return ok({ exito: true, datos: [] });
  const clubId = path.match(/^\/equipos\/(\d+)$/);
  const historialDemo = { clave: '140:2022', etiqueta: 'Liga de ejemplo · Temporada 2022', competicion: 140, temporada: 2022 };
  if (clubId) {
    const club = clubes.find(c => c.id_equipo === Number(clubId[1]));
    if (!club) return error();
    const plantilla = jugadores.filter(j => j.id_equipo === club.id_equipo).map(j => ({
      ...j, media: j.notaMedia, totalVotos: j.votos
    }));
    return ok({ exito: true, datos: { ...club, jugadores: plantilla, topJugadores: plantilla.slice(0, 3),
      partidos: partidos.filter(p => p.id_equipo_local === club.id_equipo || p.id_equipo_visitante === club.id_equipo),
      nota_general: 7.8, total_votos: 24, ambitos: [historialDemo], ambitoSeleccionado: historialDemo } });
  }
  const jugadorId = path.match(/^\/jugadores\/(\d+)$/);
  if (jugadorId) {
    const j = jugadores.find(x => x.id_jugador === Number(jugadorId[1]));
    if (!j) return error();
    return ok({ exito: true, datos: { ...j, club: clubes.find(c => c.id_equipo === j.id_equipo),
      nota_general: j.notaMedia, total_votos: j.votos, ambitos: [historialDemo], ambitoSeleccionado: historialDemo,
      estadisticas: { goles: 2, asistencias: 1, amarillas: 1, rojas: 0 },
      rendimiento: Array.from({ length: 38 }, (_, i) => i > 30 ? Number((7 + (i % 5) * .3).toFixed(1)) : null)
    } });
  }
  return error();
};
