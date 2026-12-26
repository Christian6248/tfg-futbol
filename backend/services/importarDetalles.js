const { leerPaginado } = require('./competiciones');

function prepararDetalles(f, cobertura = {}) {
  const equipos = new Set([f.teams?.home?.id, f.teams?.away?.id]);
  const id = f.fixture?.id;
  const jugadores = new Map(), participaciones = [], eventos = [];
  function jugador(p) {
    if (!Number.isSafeInteger(p?.id) || p.id < 1 || !p.name) return false;
    // La posición de una alineación corresponde al partido, no al perfil habitual.
    if (!jugadores.has(p.id)) jugadores.set(p.id, { id_jugador: p.id, nombre: p.name, posicion: null });
    return true;
  }
  const alineaciones = Array.isArray(f.lineups) && f.lineups.length === 2 &&
    f.lineups.every(l => equipos.has(l.team?.id) && Array.isArray(l.startXI) && l.startXI.length === 11 &&
      l.startXI.every(p => Number.isSafeInteger(p.player?.id) && p.player.id > 0 && p.player.name)) &&
    f.lineups[0].team.id !== f.lineups[1].team.id;
  if (alineaciones) {
    for (const l of f.lineups) {
      for (const [lista, titular] of [[l.startXI, true], [l.substitutes || [], false]]) {
        for (const fila of lista) {
          const p = fila.player;
          if (!jugador(p)) continue;
          participaciones.push({ id_partido: id, id_jugador: p.id, id_equipo: l.team.id,
            titular, posicion_campo: p.pos || null, grid: p.grid || null });
        }
      }
    }
  }
  let goles = 0, eventosIncompletos = false;
  if (Array.isArray(f.events)) {
    for (const e of f.events) {
      const detalle = String(e.detail || '').toLowerCase();
      let tipo = null;
      if (e.type === 'Goal' && !detalle.includes('missed')) tipo = detalle.includes('own goal') ? 'GOL_PROPIA' : 'GOL';
      if (e.type === 'Card') {
        if (detalle.includes('red') || detalle.includes('second yellow')) tipo = 'TARJETA_ROJA';
        else if (detalle.includes('yellow')) tipo = 'TARJETA_AMARILLA';
      }
      if (tipo === 'GOL' || tipo === 'GOL_PROPIA') goles++;
      if (!tipo) continue;
      if (!jugador(e.player)) { eventosIncompletos = true; continue; }
      eventos.push({ id_partido: id, id_jugador: e.player.id, tipo_evento: tipo, minuto: e.time?.elapsed ?? 0 });
      if (tipo === 'GOL' && jugador(e.assist)) {
        eventos.push({ id_partido: id, id_jugador: e.assist.id, tipo_evento: 'ASISTENCIA', minuto: e.time?.elapsed ?? 0 });
      }
    }
  }
  const marcador = f.goals?.home != null && f.goals?.away != null ? f.goals.home + f.goals.away : null;
  const eventosValidos = cobertura.fixtures?.events === true && Array.isArray(f.events) &&
    marcador != null && goles === marcador && !eventosIncompletos;
  return { jugadores: [...jugadores.values()], participaciones, eventos,
    alineaciones: cobertura.fixtures?.lineups === true && alineaciones, eventosValidos };
}

async function guardarDetalles(db, fixtures, cobertura) {
  async function comprobar(consulta) {
    const r = await consulta;
    if (r.error) throw r.error;
    return r.data;
  }
  const ids = fixtures.map(f => f.fixture.id);
  const partes = await leerPaginado(db, 'participacion', 'id_partido', 'id_participacion', q => q.in('id_partido', ids));
  const eventos = await leerPaginado(db, 'evento_partido', 'id_partido', 'id_evento', q => q.in('id_partido', ids));
  const conPartes = new Set(partes.map(p => p.id_partido)), conEventos = new Set(eventos.map(e => e.id_partido));
  for (const f of fixtures) {
    const id = f.fixture.id, datos = prepararDetalles(f, cobertura);
    const estado = {
      alineaciones: conPartes.has(id) ? 'existente' : datos.alineaciones ? 'importado' : 'sin_datos',
      eventos: conEventos.has(id) ? 'existente' : datos.eventosValidos ? 'importado' : 'sin_datos'
    };
    if (estado.alineaciones === 'importado' || estado.eventos === 'importado') {
      const jugadores = datos.jugadores;
      for (let i = 0; i < jugadores.length; i += 100) {
        const lote = jugadores.slice(i, i + 100);
        const existentes = await comprobar(db.from('jugador').select('id_jugador').in('id_jugador', lote.map(j => j.id_jugador)));
        const conocidos = new Set(existentes.map(j => j.id_jugador));
        const nuevos = lote.filter(j => !conocidos.has(j.id_jugador));
        if (nuevos.length) await comprobar(db.from('jugador').insert(nuevos));
      }
    }
    if (estado.alineaciones === 'importado') {
      const unicas = [...new Map(datos.participaciones.map(p => [p.id_jugador, p])).values()];
      await comprobar(db.from('participacion').insert(unicas));
    }
    if (estado.eventos === 'importado' && datos.eventos.length) {
      await comprobar(db.from('evento_partido').insert(datos.eventos));
    }
    await comprobar(db.from('partido').update({ estado_detalles: estado, detalles_sincronizados_en: new Date().toISOString() })
      .eq('id_partido', id));
  }
}

module.exports = { prepararDetalles, guardarDetalles };
