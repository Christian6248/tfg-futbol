export interface RangoDef {
  nivel: number;
  nombre: string;
  icono: string;
  descripcion: string;
  minPartidos: number;
  minJugadores: number;
  minArbitros: number;
}

export const ESCALERA_RANGOS: RangoDef[] = [
  { nivel: 1, nombre: 'Banquillo', icono: '🪑', descripcion: 'Recién llegado a la grada', minPartidos: 0, minJugadores: 0, minArbitros: 0 },
  { nivel: 2, nombre: 'Suplente de Lujo', icono: '🏃‍♂️', descripcion: 'Sumando minutos de análisis', minPartidos: 3, minJugadores: 35, minArbitros: 3 },
  { nivel: 3, nombre: 'Titular Indiscutible', icono: '⚽', descripcion: 'Voz respetada de la comunidad', minPartidos: 8, minJugadores: 100, minArbitros: 8 },
  { nivel: 4, nombre: 'Capitán de Grada', icono: '🪙', descripcion: 'Experto táctico de la comunidad', minPartidos: 18, minJugadores: 250, minArbitros: 18 },
  { nivel: 5, nombre: 'Míster de Oro', icono: '👑', descripcion: 'Máxima distinción comunitaria', minPartidos: 30, minJugadores: 450, minArbitros: 30 }
];

export function rangoPerfil(partidos: number, jugadores: number, arbitros: number): RangoDef {
  return [...ESCALERA_RANGOS].reverse().find(r => partidos >= r.minPartidos &&
    jugadores >= r.minJugadores && arbitros >= r.minArbitros) || ESCALERA_RANGOS[0];
}
