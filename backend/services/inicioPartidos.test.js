const { obtenerInicio, referencia, filtrarRonda } = require('./inicioPartidos');

function cliente(tablas) {
  return { from(tabla) {
    let filas = [...(tablas[tabla] || [])], limite = Infinity, unico = false, contar = false;
    const ordenes = [];
    return {
      select(_, opciones) { contar = !!opciones?.head; return this; },
      eq(c, v) { filas = filas.filter(f => f[c] === v); return this; },
      is(c, v) { filas = filas.filter(f => f[c] === v); return this; },
      in(c, v) { filas = filas.filter(f => v.includes(f[c])); return this; },
      gte(c, v) { filas = filas.filter(f => f[c] >= v); return this; },
      or(v) {
        const id = Number(v.match(/id_equipo_local\.eq\.(\d+)/)[1]);
        filas = filas.filter(f => f.id_equipo_local === id || f.id_equipo_visitante === id); return this;
      },
      order(c, opciones) { ordenes.push([c, opciones?.ascending !== false]); return this; },
      limit(n) { limite = n; return this; },
      maybeSingle() { unico = true; return this; },
      then(resolve, reject) {
        for (const [c, asc] of [...ordenes].reverse()) filas.sort((a, b) => String(a[c] ?? '').localeCompare(String(b[c] ?? '')) * (asc ? 1 : -1));
        const count = filas.length;
        filas = filas.slice(0, limite);
        return Promise.resolve({ data: contar ? null : unico ? filas[0] || null : filas, count }).then(resolve, reject);
      }
    };
  } };
}

const partido = (id, comp, local, visitante, fecha, jornada = 1) => ({
  id_partido: id, id_competicion: comp, temporada: 2024, jornada, ronda: null, fecha, estado: 2,
  id_equipo_local: local, id_equipo_visitante: visitante,
  local: { id_equipo: local, nombre: 'Club ' + local }, visitante: { id_equipo: visitante, nombre: 'Club ' + visitante }
});

it('prioriza el club y conserva el orden seguido sin duplicar su partido', async () => {
  const db = cliente({
    usuario: [{ id_usuario: 'uno', id_equipo_favorito: 541 }],
    usuario_competicion_seguida: [{ id_usuario: 'uno', id_competicion: 39, orden: 1 }, { id_usuario: 'uno', id_competicion: 140, orden: 2 }],
    equipo: [{ id_equipo: 541, nombre: 'Real Madrid' }],
    competicion: [{ id_competicion: 140, nombre: 'LaLiga' }, { id_competicion: 39, nombre: 'Premier League' }],
    competicion_temporada: [140, 39].map(id_competicion => ({ id_competicion, temporada: 2024, sincronizada_en: '2025-01-01' })),
    partido: [partido(1, 140, 541, 2, '2025-05-20T12:00:00'), partido(2, 140, 3, 4, '2025-05-20T14:00:00'),
      partido(3, 39, 5, 6, '2025-05-20T15:00:00')],
    resumen_votos_partido: [{ id_partido: 1, suma_partido: 16, votos_partido: 2 }]
  });
  const inicio = await obtenerInicio(db, db, 'uno');
  expect(inicio.grupos.map(g => [g.tipo, g.id])).toEqual([['club', 541], ['competicion', 39], ['competicion', 140]]);
  expect(inicio.grupos.map(g => g.partidos.map(p => p.id_partido))).toEqual([[1], [3], [2]]);
  expect(inicio.grupos[0].partidos[0].nota_media).toBe(8);
  expect(inicio.grupos[2].omitido).toBe(true);
});

it('elige el próximo partido de la semana y respeta las rondas sin nombre', async () => {
  const db = cliente({ partido: [partido(1, 140, 1, 2, '2025-05-01T12:00:00'),
    { ...partido(2, 140, 3, 4, '2025-05-06T12:00:00', 2), estado: 0 }] });
  const ref = await referencia(db, q => q.eq('id_competicion', 140), new Date('2025-05-04T12:00:00Z'));
  expect(ref.id_partido).toBe(2);
  const filas = await filtrarRonda(db.from('partido'), ref);
  expect(filas.data.map(p => p.id_partido)).toEqual([2]);
});
