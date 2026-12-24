const redondear = n => Math.round(n * 100) / 100;
const notaValida = n => n !== null && n !== undefined && Number.isFinite(Number(n)) && Number(n) >= 0 && Number(n) <= 10;

function resumenNotas(entradas) {
  const notas = entradas.filter(notaValida).map(Number);
  if (!notas.length) return { cantidad: 0, media: null, minima: null, maxima: null, desviacion: null, distribucion: Array(11).fill(0) };
  const media = notas.reduce((a, b) => a + b, 0) / notas.length;
  const varianza = notas.reduce((a, b) => a + (b - media) ** 2, 0) / notas.length;
  const distribucion = Array(11).fill(0);
  notas.forEach(n => distribucion[Math.round(n)]++);
  return { cantidad: notas.length, media: redondear(media), minima: Math.min(...notas),
    maxima: Math.max(...notas), desviacion: redondear(Math.sqrt(varianza)), distribucion };
}

function resultadoPartido(p, id) {
  if (p.goles_local == null || p.goles_visitante == null) return null;
  const local = Number(p.id_equipo_local) === Number(id);
  const favor = Number(local ? p.goles_local : p.goles_visitante);
  const contra = Number(local ? p.goles_visitante : p.goles_local);
  return { id_partido: p.id_partido, jornada: p.jornada, fecha: p.fecha, local, favor, contra,
    resultado: favor > contra ? 'V' : favor === contra ? 'E' : 'D',
    puntos: favor > contra ? 3 : favor === contra ? 1 : 0 };
}

// Solo se calcula una tabla si los resultados forman un calendario completo de ida y vuelta.
function clasificacionPorJornada(partidos, idEquipo, nombres) {
  const equipos = new Set(partidos.flatMap(p => [p.id_equipo_local, p.id_equipo_visitante]));
  const pares = new Set(partidos.map(p => p.id_equipo_local + ':' + p.id_equipo_visitante));
  const turnos = new Set(partidos.flatMap(p => [
    p.jornada + ':' + p.id_equipo_local, p.jornada + ':' + p.id_equipo_visitante
  ]));
  if (equipos.has(null) || equipos.size < 2 || partidos.length !== equipos.size * (equipos.size - 1) ||
      pares.size !== partidos.length || turnos.size !== partidos.length * 2 ||
      partidos.some(p => !p.jornada || p.goles_local == null || p.goles_visitante == null)) return null;
  const fechas = partidos.map(p => Date.parse(p.fecha)).filter(Number.isFinite);
  if (fechas.length !== partidos.length || Math.max(...fechas) - Math.min(...fechas) > 400 * 86400000) return null;
  const tabla = new Map([...equipos].map(id => [id, { id, puntos: 0, favor: 0, contra: 0 }]));
  const salida = [];
  const jornadas = [...new Set(partidos.map(p => Number(p.jornada)))].sort((a, b) => a - b);
  for (const jornada of jornadas) {
    for (const p of partidos.filter(p => Number(p.jornada) === jornada)) {
      for (const id of [p.id_equipo_local, p.id_equipo_visitante]) {
        const r = resultadoPartido(p, id);
        const t = tabla.get(id);
        t.puntos += r.puntos; t.favor += r.favor; t.contra += r.contra;
      }
    }
    const orden = [...tabla.values()].sort((a, b) => b.puntos - a.puntos ||
      (b.favor - b.contra) - (a.favor - a.contra) || b.favor - a.favor ||
      String(nombres[a.id] || a.id).localeCompare(String(nombres[b.id] || b.id)));
    salida.push({ jornada, totalEquipos: equipos.size, posicion: orden.findIndex(t => Number(t.id) === Number(idEquipo)) + 1,
      puntos: tabla.get(Number(idEquipo))?.puntos ?? null });
  }
  return salida;
}

function compararVotos(propios, comunidad) {
  const porClave = new Map();
  for (const v of comunidad) {
    if (!notaValida(v.nota)) continue;
    const a = porClave.get(v.clave) || [];
    a.push(Number(v.nota)); porClave.set(v.clave, a);
  }
  const pares = propios.filter(v => notaValida(v.nota) && porClave.has(v.clave)).map(v => {
    const a = porClave.get(v.clave);
    return [Number(v.nota), a.reduce((x, y) => x + y, 0) / a.length];
  });
  if (!pares.length) return { cantidad: 0, tuMedia: null, comunidad: null, diferencia: null };
  const tuMedia = pares.reduce((s, p) => s + p[0], 0) / pares.length;
  const media = pares.reduce((s, p) => s + p[1], 0) / pares.length;
  return { cantidad: pares.length, tuMedia: redondear(tuMedia), comunidad: redondear(media),
    diferencia: redondear(tuMedia - media) };
}

module.exports = { redondear, notaValida, resumenNotas, resultadoPartido, clasificacionPorJornada, compararVotos };
