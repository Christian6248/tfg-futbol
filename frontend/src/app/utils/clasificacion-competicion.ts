export interface EquipoCompeticion { id: number; nombre: string; logo: string | null; }
export interface PartidoCompeticion {
  id: number; fecha: string; estado: number; ronda: string | null; jornada: number | null;
  golesLocal: number | null; golesVisitante: number | null; penaltisLocal: number | null; penaltisVisitante: number | null;
  local: EquipoCompeticion; visitante: EquipoCompeticion; nota: number | null; votos: number;
}
export interface FichaCompeticion {
  competicion: number; nombre: string; pais: string; categoria: string; temporada: number; partidos: PartidoCompeticion[];
}
export interface FilaClasificacion {
  equipo: EquipoCompeticion; jugados: number; ganados: number; empatados: number; perdidos: number;
  favor: number; contra: number; puntos: number;
}
export interface TablaCompeticion { nombre: string; filas: FilaClasificacion[]; }
export interface FaseCompeticion { nombre: string; partidos: PartidoCompeticion[]; }

export function tipoRonda(ronda: string | null): 'liga' | 'grupo' | 'eliminatoria' | 'otra' {
  const r = (ronda || '').toLowerCase().trim();
  if (/^(regular season|league stage|liga regular|fase de liga)(\s*[-–]|$)/.test(r)) return 'liga';
  if (/^(group (stage|[a-z](\s|$))|fase de grupos|grupo )/.test(r)) return 'grupo';
  if (/(qualifying|play.?offs?|round of|quarter.?final|semi.?final|^final$|\d+(st|nd|rd|th) round|knockout|octavos|cuartos|semifinal)/.test(r)) return 'eliminatoria';
  return 'otra';
}

export function nombreRonda(ronda: string | null): string {
  if (!ronda) return 'Sin ronda indicada';
  const nombres: Record<string, string> = {
    'round of 16': 'Octavos de final', 'quarter-finals': 'Cuartos de final', 'semi-finals': 'Semifinales',
    'knockout round play-offs': 'Playoffs de eliminación', 'play-offs': 'Playoffs', 'final': 'Final'
  };
  return nombres[ronda.toLowerCase()] || ronda.replace(/^Regular Season\s*-\s*/i, 'Jornada ')
    .replace(/^League Stage\s*-\s*/i, 'Fase de liga · jornada ')
    .replace(/^Group Stage\s*-\s*/i, 'Fase de grupos · jornada ')
    .replace(/^Group ([A-Z])\s*-\s*/i, 'Grupo $1 · jornada ');
}

function tabla(nombre: string, partidos: PartidoCompeticion[]): TablaCompeticion {
  const equipos = new Map<number, FilaClasificacion>();
  const fila = (equipo: EquipoCompeticion) => {
    if (!equipos.has(equipo.id)) equipos.set(equipo.id, { equipo, jugados:0, ganados:0, empatados:0, perdidos:0, favor:0, contra:0, puntos:0 });
    return equipos.get(equipo.id)!;
  };
  for (const p of partidos) {
    const l = fila(p.local), v = fila(p.visitante);
    if (p.estado !== 2 || p.golesLocal == null || p.golesVisitante == null) continue;
    l.jugados++; v.jugados++; l.favor += p.golesLocal; l.contra += p.golesVisitante;
    v.favor += p.golesVisitante; v.contra += p.golesLocal;
    if (p.golesLocal === p.golesVisitante) { l.empatados++; v.empatados++; l.puntos++; v.puntos++; }
    else if (p.golesLocal > p.golesVisitante) { l.ganados++; v.perdidos++; l.puntos += 3; }
    else { v.ganados++; l.perdidos++; v.puntos += 3; }
  }
  return { nombre, filas:[...equipos.values()].sort((a,b) => b.puntos-a.puntos ||
    (b.favor-b.contra)-(a.favor-a.contra) || b.favor-a.favor || a.equipo.nombre.localeCompare(b.equipo.nombre)) };
}

export function tablasCompeticion(partidos: PartidoCompeticion[], categoria: string): TablaCompeticion[] {
  const liga = partidos.filter(p => tipoRonda(p.ronda) === 'liga' ||
    (categoria === 'liga' && !p.ronda && p.jornada != null));
  const grupos = partidos.filter(p => tipoRonda(p.ronda) === 'grupo');
  const tablas: TablaCompeticion[] = liga.length ? [tabla('Clasificación de liga', liga)] : [];
  // Si el proveedor no identifica el grupo, los enfrentamientos conectados forman cada grupo.
  const componentes: { etiqueta: string; equipos: Set<number>; partidos: PartidoCompeticion[] }[] = [];
  for (const p of grupos) {
    const etiqueta = p.ronda?.match(/^Group ([A-Z])(?:\s|$)/i)?.[1]?.toUpperCase() || '';
    const coinciden = componentes.filter(c => c.etiqueta === etiqueta &&
      (etiqueta !== '' || c.equipos.has(p.local.id) || c.equipos.has(p.visitante.id)));
    const grupo = coinciden[0] || { etiqueta, equipos:new Set<number>(), partidos:[] };
    if (!coinciden.length) componentes.push(grupo);
    for (const otro of coinciden.slice(1)) {
      otro.equipos.forEach(id => grupo.equipos.add(id)); grupo.partidos.push(...otro.partidos);
      componentes.splice(componentes.indexOf(otro),1);
    }
    grupo.equipos.add(p.local.id); grupo.equipos.add(p.visitante.id); grupo.partidos.push(p);
  }
  componentes.sort((a,b) => a.etiqueta.localeCompare(b.etiqueta) || a.partidos[0].fecha.localeCompare(b.partidos[0].fecha));
  componentes.forEach((g,i) => tablas.push(tabla(g.etiqueta ? 'Grupo ' + g.etiqueta : 'Grupo ' + (i+1), g.partidos)));
  return tablas;
}

export function fasesEliminatorias(partidos: PartidoCompeticion[]): FaseCompeticion[] {
  const fases = new Map<string, PartidoCompeticion[]>();
  for (const p of [...partidos].sort((a,b) => a.fecha.localeCompare(b.fecha))) {
    if (tipoRonda(p.ronda) !== 'eliminatoria') continue;
    const nombre = nombreRonda(p.ronda);
    if (!fases.has(nombre)) fases.set(nombre, []);
    fases.get(nombre)!.push(p);
  }
  return [...fases].map(([nombre, partidos]) => ({ nombre, partidos }));
}
