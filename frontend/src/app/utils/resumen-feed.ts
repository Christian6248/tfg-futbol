import type { EntradaFeed } from '../services/social';

export function resumenFeed(entrada: EntradaFeed) {
  const jugadores = [...(entrada.jugadores || [])].filter(j => j.nota != null)
    .sort((a, b) => b.nota - a.nota || a.nombre.localeCompare(b.nombre, 'es'));
  if (entrada.nota_partido != null) {
    return { tipo: 'partido', titulo: 'Valoró el partido', etiqueta: 'Nota del partido', nota: entrada.nota_partido, jugador: null, total: jugadores.length };
  }
  if (jugadores.length) {
    return { tipo: 'jugador', titulo: jugadores.length === 1 ? 'Valoró a un jugador' : 'Valoró a ' + jugadores.length + ' jugadores',
      etiqueta: jugadores.length === 1 ? 'Jugador' : 'Mejor valorado', nota: jugadores[0].nota, jugador: jugadores[0].nombre, total: jugadores.length };
  }
  if (entrada.nota_arbitro != null) {
    return { tipo: 'arbitro', titulo: 'Valoró al árbitro', etiqueta: 'Nota del árbitro', nota: entrada.nota_arbitro, jugador: null, total: 0 };
  }
  return { tipo: 'mvp', titulo: 'Eligió un MVP', etiqueta: 'MVP elegido', nota: null, jugador: entrada.mvp?.nombre || null, total: 0 };
}
