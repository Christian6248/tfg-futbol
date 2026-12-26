const categorias = new Set(['liga', 'copa_clubes', 'selecciones', 'otra']);
const { nombrePais } = require('../utils/paisesEquipos');
const estados = { TBD: 0, NS: 0, '1H': 1, HT: 1, '2H': 1, ET: 1, BT: 1, P: 1,
  FT: 2, AET: 2, PEN: 2, SUSP: 3, INT: 3, PST: 3, CANC: 3, ABD: 3, AWT: 3, WO: 3 };

function identificador(n) { return Number.isSafeInteger(n) && n > 0; }

function prepararCarga(liga, temporada, fixtures) {
  if (!identificador(liga?.league?.id) || !Number.isInteger(temporada)) throw new Error('Competición o temporada inválida.');
  const datosTemporada = liga.seasons?.find(t => t.year === temporada);
  if (!datosTemporada) throw new Error('La API no ofrece esa temporada para la competición.');
  const equipos = new Map(), arbitros = new Set(), partidos = [], ids = new Set();
  for (const f of fixtures) {
    if (f.league?.id !== liga.league.id || f.league?.season !== temporada ||
        !identificador(f.fixture?.id) || ids.has(f.fixture.id) ||
        !identificador(f.teams?.home?.id) || !identificador(f.teams?.away?.id) ||
        f.teams.home.id === f.teams.away.id || !Number.isFinite(Date.parse(f.fixture.date))) {
      throw new Error('La API devolvió un partido inválido, duplicado o de otra competición.');
    }
    ids.add(f.fixture.id);
    for (const equipo of [f.teams.home, f.teams.away]) {
      if (!equipo.name) throw new Error('Un equipo no tiene nombre.');
      equipos.set(equipo.id, { id_equipo: equipo.id, nombre: equipo.name, logo_url: equipo.logo || null });
    }
    const arbitro = f.fixture.referee?.trim() || null;
    if (arbitro) arbitros.add(arbitro);
    const ronda = f.league.round || null;
    const numero = ronda?.match(/^Regular Season\s*-\s*(\d+)$/i);
    partidos.push({ id_partido: f.fixture.id, fecha: new Date(f.fixture.date).toISOString(),
      estado: estados[f.fixture.status?.short] ?? 99, goles_local: f.goals?.home ?? null,
      goles_visitante: f.goals?.away ?? null, id_equipo_local: f.teams.home.id,
      id_equipo_visitante: f.teams.away.id, arbitro, jornada: numero ? Number(numero[1]) : null,
      id_competicion: liga.league.id, temporada, ronda, estado_proveedor: f.fixture.status?.short || null,
      penaltis_local: f.score?.penalty?.home ?? null, penaltis_visitante: f.score?.penalty?.away ?? null });
  }
  return { liga: { ...liga.league, country: liga.country?.name }, datosTemporada,
    equipos: [...equipos.values()], arbitros: [...arbitros], partidos };
}

function validarCategoria(categoria) {
  if (categoria && !categorias.has(categoria)) throw new Error('Categoría inválida.');
}

function asignarPaisesEquipos(carga, respuesta) {
  const paises = new Map(respuesta.filter(r => Number.isSafeInteger(r.team?.id))
    .map(r => [r.team.id, nombrePais(r.team.country)]));
  for (const equipo of carga.equipos) {
    const pais = paises.get(equipo.id_equipo);
    if (pais) equipo.pais = pais;
  }
  return carga;
}

async function comprobar(consulta) {
  const resultado = await consulta;
  if (resultado.error) throw resultado.error;
  return resultado.data;
}

async function guardarCarga(db, carga, categoria) {
  validarCategoria(categoria);
  if (!carga.partidos.length) throw new Error('No hay partidos para importar.');
  // Comprueba la migración y evita reasignar identificadores ya vinculados a otra temporada.
  const existente = await comprobar(db.from('competicion').select('*').eq('id_competicion', carga.liga.id).maybeSingle());
  for (let i = 0; i < carga.partidos.length; i += 100) {
    const lote = carga.partidos.slice(i, i + 100);
    const actuales = await comprobar(db.from('partido').select('id_partido,id_competicion,temporada,fecha,id_equipo_local,id_equipo_visitante')
      .in('id_partido', lote.map(p => p.id_partido)));
    if (actuales.some(p => p.id_competicion != null &&
        (p.id_competicion !== carga.liga.id || p.temporada !== carga.datosTemporada.year))) {
      throw new Error('Un partido existente pertenece a otra competición o temporada.');
    }
    const originales = new Map(lote.map(p => [p.id_partido, p]));
    if (actuales.some(p => p.id_competicion == null &&
        (p.id_equipo_local !== originales.get(p.id_partido).id_equipo_local ||
         p.id_equipo_visitante !== originales.get(p.id_partido).id_equipo_visitante))) {
      throw new Error('Un identificador sin asignar tiene equipos distintos. Revisa el partido antes de importar.');
    }
    if (actuales.some(p => p.id_competicion == null &&
        (!Number.isFinite(Date.parse(p.fecha)) ||
         Math.abs(Date.parse(p.fecha) - Date.parse(originales.get(p.id_partido).fecha)) > 36 * 3600000))) {
      throw new Error('Un identificador sin asignar tiene una fecha distinta. Revisa el partido antes de importar.');
    }
  }
  if (!existente) {
    await comprobar(db.from('competicion').insert({ id_competicion: carga.liga.id, nombre: carga.liga.name,
      pais: carga.liga.country || 'Internacional', categoria: categoria || (carga.liga.type === 'League' ? 'liga' : 'otra') }));
  }
  const t = carga.datosTemporada;
  await comprobar(db.from('competicion_temporada').upsert({ id_competicion: carga.liga.id, temporada: t.year,
    fecha_inicio: t.start || null, fecha_fin: t.end || null, cobertura: t.coverage || null },
    { onConflict: 'id_competicion,temporada' }));
  // Los equipos sin país confirmado conservan cualquier país guardado anteriormente.
  for (const grupo of [carga.equipos.filter(e => e.pais), carga.equipos.filter(e => !e.pais)]) {
    for (let i = 0; i < grupo.length; i += 200) {
      await comprobar(db.from('equipo').upsert(grupo.slice(i, i + 200), { onConflict: 'id_equipo' }));
    }
  }
  const idsArbitros = new Map();
  for (let i = 0; i < carga.arbitros.length; i += 50) {
    const nombres = carga.arbitros.slice(i, i + 50);
    const existentes = await comprobar(db.from('arbitro').select('id_arbitro,nombre').in('nombre', nombres));
    const conocidos = new Map(existentes.map(a => [a.nombre, a.id_arbitro]));
    const faltan = nombres.filter(n => !conocidos.has(n));
    if (faltan.length) {
      const nuevos = await comprobar(db.from('arbitro').insert(faltan.map(nombre => ({ nombre }))).select('id_arbitro,nombre'));
      for (const a of nuevos) conocidos.set(a.nombre, a.id_arbitro);
    }
    for (const [nombre, id] of conocidos) idsArbitros.set(nombre, id);
  }
  for (let i = 0; i < carga.partidos.length; i += 100) {
    const lote = carga.partidos.slice(i, i + 100).map(({ arbitro, ...p }) => ({ ...p, id_arbitro: idsArbitros.get(arbitro) ?? null }));
    await comprobar(db.from('partido').upsert(lote, { onConflict: 'id_partido' }));
  }
  await comprobar(db.from('competicion_temporada').update({ sincronizada_en: new Date().toISOString() })
    .eq('id_competicion', carga.liga.id).eq('temporada', t.year));
}

module.exports = { prepararCarga, guardarCarga, validarCategoria, asignarPaisesEquipos };
