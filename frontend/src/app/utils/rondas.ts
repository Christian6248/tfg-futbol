import { OpcionSelect } from '../components/custom-select/custom-select';

export function claveRonda(p: any): string {
  return p.ronda ? 'r:' + p.ronda : p.jornada != null ? 'j:' + p.jornada : 'sin-ronda';
}

export function etiquetaRonda(p: any): string {
  const regular = typeof p.ronda === 'string' ? p.ronda.match(/^Regular Season\s*-\s*(\d+)$/i) : null;
  if (regular) return 'Jornada ' + regular[1];
  const fase = typeof p.ronda === 'string' ? p.ronda.match(/^(League Stage|Group Stage)\s*-\s*(\d+)$/i) : null;
  if (fase) return (fase[1].toLowerCase() === 'league stage' ? 'Fase de liga' : 'Fase de grupos') + ' · Jornada ' + fase[2];
  const nombres: Record<string, string> = { 'Round of 16': 'Octavos de final', 'Quarter-finals': 'Cuartos de final',
    'Semi-finals': 'Semifinales', Final: 'Final' };
  return nombres[p.ronda] || p.ronda || (p.jornada != null ? 'Jornada ' + p.jornada : 'Sin ronda');
}

export function opcionesRondas(partidos: any[]): OpcionSelect[] {
  const opciones = new Map<string, OpcionSelect>();
  for (const p of [...partidos].sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)))) {
    const clave = claveRonda(p);
    if (!opciones.has(clave)) opciones.set(clave, { valor: clave, etiqueta: etiquetaRonda(p) });
  }
  return [...opciones.values()];
}

export function ultimaRonda(partidos: any[]): string {
  const ultimo = [...partidos].filter(p => Number(p.estado) === 1 || Number(p.estado) === 2)
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))[0];
  return ultimo ? claveRonda(ultimo) : opcionesRondas(partidos)[0]?.valor || '';
}
