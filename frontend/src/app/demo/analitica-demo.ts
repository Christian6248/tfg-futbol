import { clubes, jugadores, partidos, participaciones, leerVotosDemo } from './demo.interceptor';

function resumen(notas: number[]) {
  const distribucion = Array(11).fill(0) as number[];
  if (!notas.length) return { cantidad: 0, media: null, minima: null, maxima: null, desviacion: null, distribucion };
  const media = notas.reduce((a, b) => a + b, 0) / notas.length;
  notas.forEach(n => distribucion[Math.round(n)]++);
  const red = (n: number) => Math.round(n * 100) / 100;
  return { cantidad: notas.length, media: red(media), minima: Math.min(...notas), maxima: Math.max(...notas),
    desviacion: red(Math.sqrt(notas.reduce((s, n) => s + (n - media) ** 2, 0) / notas.length)), distribucion };
}

function muestra(media: number): number[] {
  const n = Math.round(media);
  return [n, n, Math.max(0, n - 1), n, Math.min(10, n + 1), n, Math.max(0, n - 2), n, n];
}

function jugadorDemo(id: number) {
  const j = jugadores.find(x => x.id_jugador === id);
  if (!j) return null;
  const partes = participaciones.filter(p => p.jugador.id_jugador === id);
  const goles = partes.reduce((s, p) => s + p.goles, 0);
  const asistencias = partes.reduce((s, p) => s + p.asistencias, 0);
  const amarillas = partes.reduce((s, p) => s + p.amarillas, 0);
  const rojas = partes.reduce((s, p) => s + p.rojas, 0);
  const media = Math.round(j.notaMedia);
  return { ...j, participaciones: partes.length, notas: resumen(muestra(j.notaMedia)),
    eventos: { goles, asistencias, amarillas, rojas, partidosVerificados: partes.length },
    eventosVerificados: { goles, asistencias, tarjetas: amarillas + rojas },
    conGol: resumen(goles ? [media] : []), sinGol: resumen(goles ? [] : [media]),
    conAsistencia: resumen(asistencias ? [media] : []), sinAsistencia: resumen(asistencias ? [] : [media]) };
}

function equipoDemo(id: number) {
  if (!clubes.some(c => c.id_equipo === id)) return null;
  const resultados = partidos.filter(p => p.id_equipo_local === id || p.id_equipo_visitante === id).map(p => {
    const local = p.id_equipo_local === id, favor = local ? p.goles_local : p.goles_visitante;
    const contra = local ? p.goles_visitante : p.goles_local;
    return { id_partido: p.id_partido, jornada: p.jornada, fecha: p.fecha, local, favor, contra, nota: p.nota_media,
      resultado: favor > contra ? 'V' : favor === contra ? 'E' : 'D', puntos: favor > contra ? 3 : favor === contra ? 1 : 0 };
  });
  const balance = [true, false].map(local => {
    const r = resultados.filter(p => p.local === local);
    return { local, partidos: r.length, victorias: r.filter(p => p.resultado === 'V').length,
      empates: r.filter(p => p.resultado === 'E').length, derrotas: r.filter(p => p.resultado === 'D').length,
      favor: r.reduce((s, p) => s + p.favor, 0), contra: r.reduce((s, p) => s + p.contra, 0),
      nota: r.length ? r[0].nota : null, partidosConNota: r.length, puntos: r.reduce((s, p) => s + p.puntos, 0) };
  });
  return { resultados, balance, forma: resultados.map(p => ({ jornada: p.jornada, fecha: p.fecha, puntos: p.puntos, partidos: 1 })), clasificacion: null };
}

function partidoDemo(id: number) {
  const p = partidos.find(x => x.id_partido === id);
  if (!p) return null;
  const partes = participaciones.filter(x => x.id_partido === id);
  const eventos: { minuto: number; tipo: string; nombre: string; id_equipo: number }[] = [];
  const asistentes: { minuto: number; tipo: string; nombre: string; id_equipo: number }[] = [];
  partes.forEach((j, i) => {
    for (const [tipo, n] of [['GOL', j.goles], ['ASISTENCIA', j.asistencias],
      ['TARJETA_AMARILLA', j.amarillas], ['TARJETA_ROJA', j.rojas]] as [string, number][]) {
      for (let k = 0; k < n; k++) {
        const evento = { minuto: Math.min(90, 8 + (i * 7 + k * 11) % 82), tipo, nombre: j.jugador.nombre, id_equipo: j.id_equipo };
        (tipo === 'ASISTENCIA' ? asistentes : eventos).push(evento);
      }
    }
  });
  const golesDisponibles = new Set(eventos.filter(e => e.tipo === 'GOL'));
  for (const asistencia of asistentes) {
    const gol = [...golesDisponibles].find(e => e.id_equipo === asistencia.id_equipo && e.nombre !== asistencia.nombre);
    if (gol) { asistencia.minuto = gol.minuto; golesDisponibles.delete(gol); }
    eventos.push(asistencia);
  }
  return { id_partido: id, local: p.id_equipo_local, visitante: p.id_equipo_visitante,
    equipos: Object.fromEntries(clubes.map(c => [c.id_equipo, c.nombre])),
    notas: resumen(muestra(p.nota_media)), arbitro: resumen(muestra(7)),
    eventos: eventos.sort((a, b) => a.minuto - b.minuto),
    marcadorEventos: eventos.filter(e => e.tipo === 'GOL').length, golesEsperados: p.goles_local + p.goles_visitante,
    jugadores: partes.map(j => ({ ...j, nombre: j.jugador.nombre, notas: resumen(muestra(jugadores.find(x => x.id_jugador === j.jugador.id_jugador)?.notaMedia || 7)) })) };
}

export function buscarJugadoresDemo(q: string) {
  return q.length < 2 ? [] : jugadores.filter(j => j.nombre.toLowerCase().includes(q.toLowerCase())).slice(0, 20);
}

export function datosAnaliticaDemo(tipo: string, id: number): any {
  if (tipo === 'equipo') return equipoDemo(id);
  if (tipo === 'jugador') return jugadorDemo(id);
  if (tipo === 'partido') return partidoDemo(id);
  if (tipo === 'comunidad') return { muestraPartidos: partidos.length,
    polemicos: partidos.map(p => ({ id_partido: p.id_partido, nombre: p.local.nombre + ' · ' + p.visitante.nombre,
      media: p.nota_media, desviacion: resumen(muestra(p.nota_media)).desviacion, cantidad: 9 })), arbitros: [] };
  const votos = leerVotosDemo();
  const comparar = (pares: [number, number][]) => {
    if (!pares.length) return { cantidad: 0, tuMedia: null, comunidad: null, diferencia: null };
    const tuMedia = pares.reduce((s, p) => s + p[0], 0) / pares.length;
    const comunidad = pares.reduce((s, p) => s + p[1], 0) / pares.length;
    return { cantidad: pares.length, tuMedia, comunidad, diferencia: tuMedia - comunidad };
  };
  const paresJ: [number, number][] = [];
  for (const [clave, nota] of Object.entries(votos.jugadores)) {
    const p = participaciones.find(x => x.id_participacion === Number(clave));
    const j = jugadores.find(x => x.id_jugador === p?.jugador.id_jugador);
    if (j) paresJ.push([nota, j.notaMedia]);
  }
  const paresP: [number, number][] = [], paresA: [number, number][] = [];
  for (const [clave, v] of Object.entries(votos.partidos)) {
    const p = partidos.find(x => x.id_partido === Number(clave));
    if (!p) continue;
    if (v.nota_partido != null) paresP.push([v.nota_partido, p.nota_media]);
    if (v.nota_arbitro != null) paresA.push([v.nota_arbitro, 7]);
  }
  return { jugadores: comparar(paresJ), partidos: comparar(paresP), arbitros: comparar(paresA) };
}
